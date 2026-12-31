use serde_json::{Value, json};
use sqlx::PgTransaction;

use super::terminal::with_terminal_columns;
use super::{Terminal, TerminalName, TerminalStatus};
use crate::activity::{Action, Actor, Change, Record, record};

const NAMES_OF_APPROVED_TERMINALS: &str = "terminals_approved_name";

#[derive(Debug, thiserror::Error)]
pub enum ChangeError {
    #[error("there is no terminal with this id")]
    NotFound,
    #[error("the state of the terminal had already changed")]
    StatusChanged,
    #[error("another approved terminal has this name")]
    NameTaken,
    #[error(transparent)]
    Database(sqlx::Error),
}

impl From<sqlx::Error> for ChangeError {
    fn from(error: sqlx::Error) -> Self {
        let constraint = error.as_database_error().and_then(|cause| cause.constraint());
        if constraint == Some(NAMES_OF_APPROVED_TERMINALS) { Self::NameTaken } else { Self::Database(error) }
    }
}

/// Accepts the punches of a pending or blocked terminal from now on.
pub async fn approve(actor: &Actor<'_>, id: i64, name: &TerminalName) -> Result<Terminal, ChangeError> {
    let update = with_terminal_columns!(
        "UPDATE terminals SET status = 'approved', name = $2 WHERE id = $1 RETURNING",
        ""
    );
    let mut transaction = actor.pool.begin().await?;
    let before = locked_unless(&mut transaction, id, TerminalStatus::Approved).await?;
    let after = sqlx::query_as(update).bind(id).bind(name.as_str()).fetch_one(&mut *transaction).await?;
    record_change(&mut transaction, actor.user_id, [&before, &after]).await?;
    transaction.commit().await?;
    Ok(after)
}

/// Refuses everything a pending or approved terminal sends from now on.
pub async fn block(actor: &Actor<'_>, id: i64) -> Result<Terminal, ChangeError> {
    let update = with_terminal_columns!("UPDATE terminals SET status = 'blocked' WHERE id = $1 RETURNING", "");
    let mut transaction = actor.pool.begin().await?;
    let before = locked_unless(&mut transaction, id, TerminalStatus::Blocked).await?;
    let after = sqlx::query_as(update).bind(id).fetch_one(&mut *transaction).await?;
    record_change(&mut transaction, actor.user_id, [&before, &after]).await?;
    transaction.commit().await?;
    Ok(after)
}

/// The terminal as it is now, and nobody else can change it meanwhile.
async fn locked_unless(
    transaction: &mut PgTransaction<'_>,
    id: i64,
    unwanted: TerminalStatus,
) -> Result<Terminal, ChangeError> {
    let lock = with_terminal_columns!("SELECT", "FROM terminals WHERE id = $1 FOR UPDATE");
    let terminal: Option<Terminal> = sqlx::query_as(lock).bind(id).fetch_optional(&mut **transaction).await?;
    let terminal = terminal.ok_or(ChangeError::NotFound)?;
    if terminal.status == unwanted { Err(ChangeError::StatusChanged) } else { Ok(terminal) }
}

async fn record_change(
    transaction: &mut PgTransaction<'_>,
    actor_id: i64,
    [before, after]: [&Terminal; 2],
) -> Result<(), sqlx::Error> {
    let is_approved = after.status == TerminalStatus::Approved;
    let action = if is_approved { Action::TerminalApproved } else { Action::TerminalBlocked };
    let subject = Some(after.name.as_ref().unwrap_or(&after.serial_number).as_str());
    let change = Change::between(&what_is_recorded(before), &what_is_recorded(after));
    record(transaction, actor_id, Record { action, subject, change }).await
}

fn what_is_recorded(terminal: &Terminal) -> Value {
    json!({ "name": terminal.name, "status": terminal.status })
}
