//! Who sends each message, and whether it is accepted.

use axum::extract::{Query, Request, State};
use axum::middleware::Next;
use axum::response::Response;
use serde::Deserialize;

use super::ReceiverState;
use super::refusal::Refusal;
use crate::terminals::{Terminal, TerminalStatus, announce, record_contact};

const LONGEST_SERIAL_NUMBER: usize = 32;

#[derive(Deserialize)]
struct Caller {
    #[serde(rename = "SN")]
    serial_number: String,
}

/// Saves the contact of every terminal, but only lets the approved ones in.
/// The others are refused from their first message, before they get their
/// options, so that they have no reason to send punches yet.
pub(super) async fn identify(
    State(state): State<ReceiverState>,
    mut request: Request,
    next: Next,
) -> Result<Response, Refusal> {
    let terminal = contact_of(&state, &serial_number_in(&request)?).await?;
    if terminal.status != TerminalStatus::Approved {
        return Err(Refusal::NotApproved);
    }
    request.extensions_mut().insert(terminal);
    Ok(next.run(request).await)
}

fn serial_number_in(request: &Request) -> Result<String, Refusal> {
    let caller = Query::<Caller>::try_from_uri(request.uri()).map_err(|_| Refusal::InvalidSerialNumber)?;
    let serial_number = caller.0.serial_number;
    if is_valid(&serial_number) { Ok(serial_number) } else { Err(Refusal::InvalidSerialNumber) }
}

fn is_valid(serial_number: &str) -> bool {
    let is_allowed = |letter: u8| letter.is_ascii_alphanumeric() || letter == b'-' || letter == b'_';
    (1..=LONGEST_SERIAL_NUMBER).contains(&serial_number.len()) && serial_number.bytes().all(is_allowed)
}

async fn contact_of(state: &ReceiverState, serial_number: &str) -> Result<Terminal, Refusal> {
    let contact = record_contact(state.pool()?, serial_number).await.map_err(|error| state.failed(error))?;
    let Some(terminal) = contact else {
        tracing::warn!(serial_number, "a new terminal was refused, because too many are waiting for approval");
        return Err(Refusal::NotApproved);
    };
    announce(&state.events, &terminal);
    Ok(terminal)
}
