//! `GET /api/events`: the live events, over a WebSocket. It opens without a
//! session, because the page needs to know how the server is before the login.
//! A browser can't add a header to it, so the client says which session it has
//! with its first message.

mod audience;
mod client;
mod listener;

use axum::extract::State;
use axum::extract::ws::WebSocketUpgrade;
use axum::extract::ws::rejection::WebSocketUpgradeRejection;
use axum::response::Response;

use super::{ApiError, ApiState};
use client::Client;

/// In bytes. A client only sends the key of its session.
const LONGEST_MESSAGE: usize = 4096;

pub(super) async fn events(
    upgrade: Result<WebSocketUpgrade, WebSocketUpgradeRejection>,
    State(state): State<ApiState>,
) -> Result<Response, ApiError> {
    let upgrade = upgrade.map_err(|rejection| ApiError::BadRequest(rejection.body_text()))?;
    let upgrade = upgrade.max_message_size(LONGEST_MESSAGE).max_frame_size(LONGEST_MESSAGE);
    Ok(upgrade.on_upgrade(|socket| Client::new(socket, state).serve()))
}
