use sqlx::PgConnection;
use sqlx::migrate::{MigrateError, Migrator};

use super::problem::Problem;

/// Applies the missing migrations and returns the schema version.
pub(super) async fn apply(migrations: &Migrator, connection: &mut PgConnection) -> Result<i64, Problem> {
    migrations.run_direct(None, connection, false).await.map_err(problem_of)?;
    Ok(migrations.iter().map(|migration| migration.version).max().unwrap_or_default())
}

fn problem_of(error: MigrateError) -> Problem {
    match error {
        MigrateError::VersionMissing(version) => Problem::TooNew { version },
        MigrateError::Execute(cause) | MigrateError::ExecuteMigration(cause, _) if lost_connection(&cause) => {
            Problem::unreachable(&cause)
        }
        other => Problem::MigrationFailed { detail: other.to_string() },
    }
}

/// Codes of class 08 are connection errors, and 57P is a server shutting down.
fn lost_connection(error: &sqlx::Error) -> bool {
    match error {
        sqlx::Error::Io(_) => true,
        sqlx::Error::Database(database) => {
            database.code().is_some_and(|code| code.starts_with("08") || code.starts_with("57P"))
        }
        _ => false,
    }
}
