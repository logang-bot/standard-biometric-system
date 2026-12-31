use sqlx::{PgExecutor, PgPool};

use super::user::with_user_columns;
use super::{User, Username};

/// What a login is checked against. It stays inside the server.
#[derive(sqlx::FromRow)]
pub(crate) struct Credentials {
    pub(crate) user_id: i64,
    pub(crate) password_hash: String,
    pub(crate) active: bool,
}

/// Every user, with the active ones first and in order of name.
pub async fn list(pool: &PgPool) -> Result<Vec<User>, sqlx::Error> {
    let every_user = with_user_columns!(
        "SELECT",
        r#"FROM users ORDER BY active DESC, lower(name COLLATE "und-x-icu"), users.id"#
    );
    sqlx::query_as(every_user).fetch_all(pool).await
}

/// Whether someone can administer the system.
pub async fn has_active_admin(executor: impl PgExecutor<'_>) -> Result<bool, sqlx::Error> {
    let exists = "SELECT EXISTS (SELECT 1 FROM users WHERE role = 'admin' AND active)";
    sqlx::query_scalar(exists).fetch_one(executor).await
}

pub(crate) async fn find(pool: &PgPool, username: &Username) -> Result<Option<User>, sqlx::Error> {
    let by_username = with_user_columns!("SELECT", "FROM users WHERE username = $1");
    sqlx::query_as(by_username).bind(username.as_str()).fetch_optional(pool).await
}

pub(crate) async fn credentials(pool: &PgPool, username: &Username) -> Result<Option<Credentials>, sqlx::Error> {
    let by_username = "SELECT id AS user_id, password_hash, active FROM users WHERE username = $1";
    sqlx::query_as(by_username).bind(username.as_str()).fetch_optional(pool).await
}

pub(crate) async fn password_hash(pool: &PgPool, user_id: i64) -> Result<String, sqlx::Error> {
    sqlx::query_scalar("SELECT password_hash FROM users WHERE id = $1").bind(user_id).fetch_one(pool).await
}
