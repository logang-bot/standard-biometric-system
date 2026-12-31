use sqlx::{PgConnection, PgPool};

use super::Terminal;
use super::terminal::with_terminal_columns;

/// Any device on the network can present itself, and this keeps one from
/// filling the list.
pub const MOST_PENDING: i64 = 20;

const ONE_NEW_TERMINAL_AT_A_TIME: i64 = 8081;

/// Every terminal, with the newest pending ones first.
pub async fn list(pool: &PgPool) -> Result<Vec<Terminal>, sqlx::Error> {
    let every_terminal = with_terminal_columns!(
        "SELECT",
        "FROM terminals
         ORDER BY array_position(ARRAY['pending', 'approved', 'blocked'], status), lower(name), id DESC"
    );
    sqlx::query_as(every_terminal).fetch_all(pool).await
}

/// Saves that a terminal made contact, and adds it as pending if it is new.
/// Gives nothing if it is new and there are already too many pending.
pub async fn record_contact(pool: &PgPool, serial_number: &str) -> Result<Option<Terminal>, sqlx::Error> {
    let known = update_contact(&mut *pool.acquire().await?, serial_number).await?;
    if known.is_some() { Ok(known) } else { add_pending(pool, serial_number).await }
}

async fn update_contact(connection: &mut PgConnection, serial_number: &str) -> Result<Option<Terminal>, sqlx::Error> {
    let update = with_terminal_columns!(
        "UPDATE terminals SET last_contact_at = now() WHERE serial_number = $1 RETURNING",
        ""
    );
    sqlx::query_as(update).bind(serial_number).fetch_optional(connection).await
}

/// Holds a lock while it counts and inserts, so that the limit is exact.
async fn add_pending(pool: &PgPool, serial_number: &str) -> Result<Option<Terminal>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let lock = sqlx::query("SELECT pg_advisory_xact_lock($1)").bind(ONE_NEW_TERMINAL_AT_A_TIME);
    lock.execute(&mut *transaction).await?;
    let terminal = match update_contact(&mut transaction, serial_number).await? {
        Some(added_meanwhile) => Some(added_meanwhile),
        None => insert_if_there_is_room(&mut transaction, serial_number).await?,
    };
    transaction.commit().await?;
    Ok(terminal)
}

async fn insert_if_there_is_room(
    connection: &mut PgConnection,
    serial_number: &str,
) -> Result<Option<Terminal>, sqlx::Error> {
    let insert = with_terminal_columns!(
        "INSERT INTO terminals (serial_number)
         SELECT $1 WHERE (SELECT count(*) FROM terminals WHERE status = 'pending') < $2
         RETURNING",
        ""
    );
    sqlx::query_as(insert).bind(serial_number).bind(MOST_PENDING).fetch_optional(connection).await
}
