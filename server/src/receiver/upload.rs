//! What a terminal sends: its punches are saved, and the rest is thrown away.

use axum::Extension;
use axum::body::{Body, Bytes};
use axum::extract::{Query, Request, State};
use http_body_util::{BodyExt, LengthLimitError, Limited};
use serde::Deserialize;
use serde_json::json;

use super::ReceiverState;
use super::attendance::{self, Lines};
use super::refusal::Refusal;
use crate::events::PUNCHES_ADDED;
use crate::punches::{Saved, Upload, save_upload};
use crate::terminals::Terminal;

const PUNCHES: &str = "ATTLOG";
const LONGEST_KIND: usize = 10;

#[derive(Default, Deserialize)]
struct Sent {
    #[serde(default)]
    table: String,
}

pub(super) async fn receive(
    State(state): State<ReceiverState>,
    Extension(terminal): Extension<Terminal>,
    request: Request,
) -> Result<String, Refusal> {
    let sent = Query::<Sent>::try_from_uri(request.uri()).map(|query| query.0).unwrap_or_default();
    if sent.table.eq_ignore_ascii_case(PUNCHES) {
        return save_punches(&state, &terminal, request.into_body()).await;
    }
    let kind = safe_to_log(&sent.table);
    tracing::info!(serial_number = terminal.serial_number, kind, "something that isn't a punch was thrown away");
    acknowledge(request.into_body()).await.map(str::to_owned)
}

/// The answer is `OK` only after everything is saved.
async fn save_punches(state: &ReceiverState, terminal: &Terminal, body: Body) -> Result<String, Refusal> {
    let bytes = whole(body, state.limits.upload_bytes).await.inspect_err(|refusal| log_if_stuck(terminal, refusal))?;
    let lines = attendance::read(&String::from_utf8_lossy(&bytes));
    let upload = Upload { terminal_id: terminal.id, punches: &lines.punches, unreadable: &lines.unreadable };
    let saved = save_upload(state.pool()?, &upload).await.map_err(|error| state.failed(error))?;
    log_counts(terminal, &lines, &saved);
    announce_new(state, &saved);
    Ok(format!("OK: {}", lines.count()))
}

async fn whole(body: Body, limit: usize) -> Result<Bytes, Refusal> {
    let collected = Limited::new(body, limit).collect().await;
    collected
        .map(|collected| collected.to_bytes())
        .map_err(|error| if error.is::<LengthLimitError>() { Refusal::TooLarge } else { Refusal::Interrupted })
}

/// The terminal would send it again and again, and nobody would notice.
fn log_if_stuck(terminal: &Terminal, refusal: &Refusal) {
    if matches!(refusal, Refusal::TooLarge) {
        let serial_number = &terminal.serial_number;
        tracing::error!(serial_number, "an upload is too large, so its punches are not saved");
    }
}

/// Without employee numbers or times, which are personal data.
fn log_counts(terminal: &Terminal, lines: &Lines, saved: &Saved) {
    let Saved { new, repeated, .. } = saved;
    let (unreadable, discarded) = (lines.unreadable.len(), lines.discarded);
    let serial_number = &terminal.serial_number;
    tracing::info!(serial_number, new, repeated, unreadable, discarded, "punches received");
}

/// Only the days: the application asks again for the ones it is showing.
fn announce_new(state: &ReceiverState, saved: &Saved) {
    if saved.new > 0 {
        state.events.publish(PUNCHES_ADDED, json!({ "days": saved.days }));
    }
}

/// The terminal writes this name, so it could be anything.
fn safe_to_log(kind: &str) -> &str {
    let is_a_name =
        kind.len() <= LONGEST_KIND && kind.bytes().all(|letter| letter.is_ascii_uppercase() || letter == b'_');
    if is_a_name { kind } else { "unknown" }
}

/// Reads the message in pieces and drops each one, so that fingerprints never
/// become a value that a log or an error could show.
pub(super) async fn acknowledge(mut body: Body) -> Result<&'static str, Refusal> {
    while let Some(piece) = body.frame().await {
        piece.map_err(|_| Refusal::Interrupted)?;
    }
    Ok("OK")
}
