use tokio::time::error::Elapsed;

use super::DatabaseState;

#[derive(Debug, PartialEq, thiserror::Error)]
pub(super) enum Problem {
    #[error("the database can't be reached: {detail}")]
    Unreachable { detail: String },
    #[error("the database has migration {version}, from a newer version of the server; nothing was changed")]
    TooNew { version: i64 },
    #[error("a migration failed and was undone: {detail}")]
    MigrationFailed { detail: String },
}

impl From<sqlx::Error> for Problem {
    fn from(error: sqlx::Error) -> Self {
        Self::unreachable(&error)
    }
}

impl From<Elapsed> for Problem {
    fn from(_: Elapsed) -> Self {
        Self::Unreachable { detail: "it doesn't answer".into() }
    }
}

impl Problem {
    pub(super) fn unreachable(error: &sqlx::Error) -> Self {
        let refused_user = error
            .as_database_error()
            .is_some_and(|cause| cause.code().is_some_and(|code| code.starts_with("28")));
        let detail = if refused_user { "it refused the user or the password".into() } else { error.to_string() };
        Self::Unreachable { detail }
    }

    pub(super) fn state(&self) -> DatabaseState {
        match self {
            Self::Unreachable { .. } => DatabaseState::Unavailable,
            Self::TooNew { .. } => DatabaseState::TooNew,
            Self::MigrationFailed { .. } => DatabaseState::MigrationFailed,
        }
    }

    pub(super) fn can_be_retried(&self) -> bool {
        matches!(self, Self::Unreachable { .. })
    }
}

/// Codes of class 08 are connection errors, and 57P is a server shutting down.
pub fn is_lost_connection(error: &sqlx::Error) -> bool {
    match error {
        sqlx::Error::Io(_) | sqlx::Error::PoolTimedOut | sqlx::Error::PoolClosed => true,
        sqlx::Error::Database(database) => {
            database.code().is_some_and(|code| code.starts_with("08") || code.starts_with("57P"))
        }
        _ => false,
    }
}
