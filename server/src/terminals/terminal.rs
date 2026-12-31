use chrono::{DateTime, Utc};
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, sqlx::Type)]
#[serde(rename_all = "snake_case")]
#[sqlx(type_name = "text", rename_all = "snake_case")]
pub enum TerminalStatus {
    Pending,
    Approved,
    Blocked,
}

/// A terminal as the API and the events give it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Terminal {
    pub id: i64,
    pub serial_number: String,
    pub name: Option<String>,
    pub status: TerminalStatus,
    /// Calculated with each query, so that it can't be wrong after a restart.
    pub connected: bool,
    pub first_contact_at: DateTime<Utc>,
    pub last_contact_at: DateTime<Utc>,
}

/// Completes a statement with the columns of a `Terminal`, and then with
/// whatever goes after them.
macro_rules! with_terminal_columns {
    ($before:literal, $after:literal) => {
        concat!(
            $before,
            " id, serial_number, name, status, first_contact_at, last_contact_at,
              status = 'approved' AND last_contact_at > now() - interval '5 minutes' AS connected ",
            $after
        )
    };
}

pub(super) use with_terminal_columns;
