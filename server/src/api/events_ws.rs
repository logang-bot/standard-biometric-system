//! `GET /api/events`: the live events, over a WebSocket.

use std::sync::Arc;

use axum::extract::State;
use axum::extract::ws::rejection::WebSocketUpgradeRejection;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::response::Response;
use serde_json::json;
use tokio::sync::broadcast::error::RecvError;
use tokio::time::{Interval, interval_at};

use super::health::Health;
use super::{ApiError, ApiState};
use crate::events::{Event, HELLO, RESYNC, Subscription};

pub(super) async fn events(
    upgrade: Result<WebSocketUpgrade, WebSocketUpgradeRejection>,
    State(state): State<ApiState>,
) -> Result<Response, ApiError> {
    let upgrade = upgrade.map_err(|rejection| ApiError::BadRequest(rejection.body_text()))?;
    Ok(upgrade.on_upgrade(|socket| Client::new(socket, state).serve()))
}

struct Client {
    socket: WebSocket,
    state: ApiState,
    seq_before: u64,
    events: Subscription,
    ping: Interval,
}

impl Client {
    fn new(socket: WebSocket, state: ApiState) -> Self {
        let (seq_before, events) = state.events.subscribe();
        let ping = interval_at(tokio::time::Instant::now() + state.ping_every, state.ping_every);
        Self { socket, state, seq_before, events, ping }
    }

    async fn serve(mut self) {
        let hello = Event { seq: self.seq_before, kind: HELLO, data: json!(Health::of(&self.state)) };
        let mut connected = self.send(&hello).await;
        while connected {
            connected = self.next_step().await;
        }
    }

    /// Returns whether the client is still there.
    async fn send(&mut self, event: &Event) -> bool {
        let text = json!(event).to_string();
        self.socket.send(Message::Text(text.into())).await.is_ok()
    }

    async fn next_step(&mut self) -> bool {
        tokio::select! {
            event = self.events.recv() => self.deliver(event).await,
            _ = self.ping.tick() => self.socket.send(Message::Ping(Vec::new().into())).await.is_ok(),
            message = self.socket.recv() => !matches!(message, None | Some(Err(_) | Ok(Message::Close(_)))),
        }
    }

    async fn deliver(&mut self, received: Result<Arc<Event>, RecvError>) -> bool {
        match received {
            Ok(event) => self.send(&event).await,
            Err(RecvError::Lagged(missed)) => self.resync(missed).await,
            Err(RecvError::Closed) => false,
        }
    }

    /// Starts again from now, so that every event after `resync` is newer.
    async fn resync(&mut self, missed: u64) -> bool {
        tracing::warn!(missed, "a client fell behind and has to load its data again");
        let (seq, events) = self.state.events.subscribe();
        self.events = events;
        self.send(&Event { seq, kind: RESYNC, data: json!({}) }).await
    }
}
