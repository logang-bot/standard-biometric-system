use server::access::{Access, Checks, Hashing, Opened, Password, SessionKey};
use server::activity::Actor;
use server::users::Role;
use sqlx::PgPool;
use tokio::sync::OnceCell;

/// Of every user that the tests add.
pub const PASSWORD: &str = "una clave de prueba";

pub fn password(text: &str) -> Password {
    serde_json::from_value(text.into()).unwrap()
}

/// Hashing is slow, so all the tests share one.
pub async fn password_hash() -> &'static str {
    static HASH: OnceCell<String> = OnceCell::const_new();
    HASH.get_or_init(|| async { Hashing::default().hash(PASSWORD).await }).await
}

/// Adds an active user without going through the rules of the server.
pub async fn insert_user(pool: &PgPool, username: &str, role: Role) -> i64 {
    let insert = "INSERT INTO users (username, name, role, password_hash, password_is_temporary)
        VALUES ($1, $1, $2, $3, false)
        ON CONFLICT (username) DO UPDATE SET role = excluded.role RETURNING id";
    let query = sqlx::query_scalar(insert).bind(username).bind(role).bind(password_hash().await);
    query.fetch_one(pool).await.unwrap()
}

/// The same one each time.
pub async fn insert_admin(pool: &PgPool) -> i64 {
    insert_user(pool, "admin", Role::Admin).await
}

pub async fn actor_in(pool: &PgPool) -> Actor<'_> {
    Actor { pool, user_id: insert_admin(pool).await }
}

pub async fn log_in(pool: &PgPool, username: &str) -> Opened {
    let access = Access { pool, checks: &Checks::default() };
    access.log_in(username, &password(PASSWORD)).await.unwrap()
}

/// An open session of a user who is added if they aren't there yet.
pub async fn session_of(pool: &PgPool, username: &str, role: Role) -> SessionKey {
    insert_user(pool, username, role).await;
    log_in(pool, username).await.key
}

pub async fn change_user(pool: &PgPool, username: &str, change: &'static str) {
    let updated = sqlx::query(change).bind(username).execute(pool).await.unwrap();
    assert_eq!(updated.rows_affected(), 1, "{change}");
}

pub const DEACTIVATE: &str = "UPDATE users SET active = false WHERE username = $1";
pub const MAKE_TEMPORARY: &str = "UPDATE users SET password_is_temporary = true WHERE username = $1";
