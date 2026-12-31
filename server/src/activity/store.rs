use serde::Serialize;
use sqlx::{PgPool, PgTransaction};

use super::{Entry, Record};

const ENTRIES_IN_A_PAGE: usize = 50;

/// Some changes, with the newest first.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub entries: Vec<Entry>,
    pub has_earlier: bool,
}

/// It needs a transaction, so that a change is never saved without its record.
pub async fn record(
    transaction: &mut PgTransaction<'_>,
    user_id: i64,
    record: Record<'_>,
) -> Result<(), sqlx::Error> {
    let Record { action, subject, change } = record;
    let insert = "INSERT INTO activity (user_id, action, subject, before, after) VALUES ($1, $2, $3, $4, $5)";
    let query = sqlx::query(insert).bind(user_id).bind(action).bind(subject);
    query.bind(change.before).bind(change.after).execute(&mut **transaction).await.map(drop)
}

/// The newest changes, or the ones before another one. It asks for one more
/// than it gives, to know whether there are earlier ones.
pub async fn page_before(pool: &PgPool, before: Option<i64>) -> Result<Page, sqlx::Error> {
    let newest_first = "SELECT activity.id, happened_at, users.name AS user_name, username, action, subject,
            before, after
        FROM activity JOIN users ON users.id = user_id
        WHERE $1::bigint IS NULL OR activity.id < $1
        ORDER BY activity.id DESC LIMIT $2";
    let query = sqlx::query_as(newest_first).bind(before).bind(ENTRIES_IN_A_PAGE as i64 + 1);
    let mut entries: Vec<Entry> = query.fetch_all(pool).await?;
    let has_earlier = entries.len() > ENTRIES_IN_A_PAGE;
    entries.truncate(ENTRIES_IN_A_PAGE);
    Ok(Page { entries, has_earlier })
}
