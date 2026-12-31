use std::fmt;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::{PgConnection, PgPool};

use crate::users::{User, with_user_columns};

/// What proves who makes a request. The page gets it once, and only its hash
/// is saved. It is random, so a fast hash is enough.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct SessionKey(String);

impl SessionKey {
    fn create() -> Self {
        let mut bytes = [0u8; 32];
        getrandom::fill(&mut bytes).expect("the system gives random numbers");
        Self(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    fn hash(&self) -> Vec<u8> {
        Sha256::digest(&self.0).to_vec()
    }
}

impl From<&str> for SessionKey {
    fn from(text: &str) -> Self {
        Self(text.to_owned())
    }
}

impl fmt::Debug for SessionKey {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("SessionKey(***)")
    }
}

/// An open session, with its user as they are now.
#[derive(Debug, Clone, PartialEq, Eq, sqlx::FromRow)]
pub struct Session {
    #[sqlx(rename = "session_id")]
    pub id: i64,
    pub expires_at: DateTime<Utc>,
    #[sqlx(flatten)]
    pub user: User,
}

/// Opens a session only if the user is still active and still has the password
/// that was checked. Checking it is slow, and meanwhile an admin can have
/// changed them, or be doing it now: `FOR SHARE` waits for them to finish.
pub(crate) async fn open(
    connection: &mut PgConnection,
    user_id: i64,
    checked_hash: &str,
) -> Result<Option<SessionKey>, sqlx::Error> {
    let key = SessionKey::create();
    let insert = "INSERT INTO sessions (user_id, key_hash, expires_at)
        SELECT id, $2, now() + interval '12 hours'
        FROM users WHERE id = $1 AND active AND password_hash = $3 FOR SHARE";
    let query = sqlx::query(insert).bind(user_id).bind(key.hash()).bind(checked_hash);
    let opened = query.execute(connection).await?.rows_affected() == 1;
    Ok(opened.then_some(key))
}

/// Asks each time, so that a change to the user applies at once.
pub async fn find(pool: &PgPool, key: &SessionKey) -> Result<Option<Session>, sqlx::Error> {
    let open_with_key = with_user_columns!(
        "SELECT sessions.id AS session_id, expires_at,",
        "FROM sessions JOIN users ON users.id = user_id
         WHERE key_hash = $1 AND ended_at IS NULL AND expires_at > now() AND active"
    );
    sqlx::query_as(open_with_key).bind(key.hash()).fetch_optional(pool).await
}

pub async fn end(pool: &PgPool, id: i64) -> Result<(), sqlx::Error> {
    let end = "UPDATE sessions SET ended_at = now() WHERE id = $1 AND ended_at IS NULL";
    sqlx::query(end).bind(id).execute(pool).await.map(drop)
}

/// Ends every session of a user, except perhaps the one they are using.
pub(crate) async fn end_all_of(
    connection: &mut PgConnection,
    user_id: i64,
    except: Option<i64>,
) -> Result<(), sqlx::Error> {
    let end = "UPDATE sessions SET ended_at = now()
        WHERE user_id = $1 AND ended_at IS NULL AND id IS DISTINCT FROM $2";
    sqlx::query(end).bind(user_id).bind(except).execute(connection).await.map(drop)
}
