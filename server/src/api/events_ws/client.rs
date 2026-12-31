use std::future::pending;
use std::sync::Arc;
use std::time::Duration;

use axum::extract::ws::{Message, WebSocket};
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::broadcast::error::RecvError;
use tokio::time::{Interval, interval_at, sleep};

use super::audience::may_see;
use super::listener::{Listener, Notice};
use crate::access::SessionKey;
use crate::api::ApiState;
use crate::api::health::Health;
use crate::events::{Audience, DATABASE_CHANGED, Event, HELLO, RESYNC, SESSION_TO_CHECK, Subscription};

/// What a client can say.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum FromClient {
    Session { key: SessionKey },
}

pub(super) struct Client {
    socket: WebSocket,
    state: ApiState,
    events: Subscription,
    /// Of the last event before what is sent next.
    seq: u64,
    listener: Listener,
    ping: Interval,
}

impl Client {
    pub(super) fn new(socket: WebSocket, state: ApiState) -> Self {
        let (seq, events) = state.events.subscribe();
        let ping = interval_at(tokio::time::Instant::now() + state.ping_every, state.ping_every);
        Self { socket, state, events, seq, listener: Listener::default(), ping }
    }

    pub(super) async fn serve(mut self) {
        let hello = json!(Health::of(&self.state));
        let mut connected = self.tell(HELLO, hello).await;
        while connected {
            connected = self.next_step().await;
        }
    }

    /// Sends what is only for this client. Returns whether it is still there.
    async fn tell(&mut self, kind: &'static str, data: Value) -> bool {
        self.send(&Event { seq: self.seq, kind, data, audience: Audience::Everyone }).await
    }

    async fn send(&mut self, event: &Event) -> bool {
        let text = json!(event).to_string();
        self.socket.send(Message::Text(text.into())).await.is_ok()
    }

    async fn next_step(&mut self) -> bool {
        let time_left = self.listener.time_left();
        tokio::select! {
            event = self.events.recv() => self.receive(event).await,
            message = self.socket.recv() => self.hear(message).await,
            () = after(time_left) => self.look_at_session_again().await,
            _ = self.ping.tick() => self.ping().await,
        }
    }

    async fn receive(&mut self, received: Result<Arc<Event>, RecvError>) -> bool {
        match received {
            Ok(event) => self.deliver(&event).await,
            Err(RecvError::Lagged(missed)) => self.resync(missed).await,
            Err(RecvError::Closed) => false,
        }
    }

    async fn deliver(&mut self, event: &Event) -> bool {
        self.seq = event.seq;
        if !may_see(event.audience, self.listener.user()) {
            return true;
        }
        if event.kind == SESSION_TO_CHECK {
            return self.look_at_session_again().await;
        }
        self.send(event).await && (!DATABASE_CHANGED.is_of(event) || self.retry_session().await)
    }

    async fn look_at_session_again(&mut self) -> bool {
        let notice = self.listener.look_again(&self.state).await;
        self.tell_if_any(notice).await
    }

    async fn tell_if_any(&mut self, notice: Option<Notice>) -> bool {
        match notice {
            Some((kind, data)) => self.tell(kind, data).await,
            None => true,
        }
    }

    async fn retry_session(&mut self) -> bool {
        let notice = self.listener.retry(&self.state).await;
        self.tell_if_any(notice).await
    }

    /// Starts again from now, so that every event after `resync` is newer. The
    /// end of its session can be among what it missed.
    async fn resync(&mut self, missed: u64) -> bool {
        tracing::warn!(missed, "a client fell behind and has to load its data again");
        (self.seq, self.events) = self.state.events.subscribe();
        self.look_at_session_again().await && self.tell(RESYNC, json!({})).await
    }

    /// Anything that isn't expected is ignored.
    async fn hear(&mut self, message: Option<Result<Message, axum::Error>>) -> bool {
        match message {
            None | Some(Err(_) | Ok(Message::Close(_))) => false,
            Some(Ok(Message::Text(text))) => self.understand(&text).await,
            Some(Ok(_)) => true,
        }
    }

    async fn understand(&mut self, text: &str) -> bool {
        let Ok(FromClient::Session { key }) = serde_json::from_str(text) else { return true };
        let notice = self.listener.start(&self.state, key).await;
        self.tell_if_any(notice).await
    }

    async fn ping(&mut self) -> bool {
        self.socket.send(Message::Ping(Vec::new().into())).await.is_ok() && self.retry_session().await
    }
}

async fn after(time: Option<Duration>) {
    match time {
        Some(time) => sleep(time).await,
        None => pending().await,
    }
}
