use sqlx::PgPool;

use super::terminal::with_terminal_columns;
use super::{Terminal, TerminalName};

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
pub async fn approve(pool: &PgPool, id: i64, name: &TerminalName) -> Result<Terminal, ChangeError> {
    let update = with_terminal_columns!(
        "UPDATE terminals SET status = 'approved', name = $2
         WHERE id = $1 AND status IN ('pending', 'blocked') RETURNING",
        ""
    );
    let changed = sqlx::query_as(update).bind(id).bind(name.as_str()).fetch_optional(pool).await?;
    changed_or_why_not(pool, id, changed).await
}

/// Refuses everything a pending or approved terminal sends from now on.
pub async fn block(pool: &PgPool, id: i64) -> Result<Terminal, ChangeError> {
    let update = with_terminal_columns!(
        "UPDATE terminals SET status = 'blocked' WHERE id = $1 AND status IN ('pending', 'approved') RETURNING",
        ""
    );
    let changed = sqlx::query_as(update).bind(id).fetch_optional(pool).await?;
    changed_or_why_not(pool, id, changed).await
}

async fn changed_or_why_not(pool: &PgPool, id: i64, changed: Option<Terminal>) -> Result<Terminal, ChangeError> {
    if let Some(terminal) = changed {
        return Ok(terminal);
    }
    let exists = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM terminals WHERE id = $1)").bind(id);
    Err(if exists.fetch_one(pool).await? { ChangeError::StatusChanged } else { ChangeError::NotFound })
}
