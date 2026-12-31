use serde::Serialize;
use sqlx::PgPool;

use super::{Access, MustWait, Password, SessionKey, Tried, session};
use crate::users::{self, Credentials, User, Username};

/// Of a password that nobody has. A username that doesn't exist is checked
/// against it, so that it takes the same time as one that does.
const HASH_OF_NOBODY: &str =
    "$argon2id$v=19$m=19456,t=2,p=1$6WvwHrlDmGqAGt6HltHfNg$+EjQIHTtOjelPYnuvIcooP+GJ4zArYYdLVFQQCI4550";

#[derive(Debug, thiserror::Error)]
pub enum LoginError {
    #[error("the username or the password is wrong")]
    WrongCredentials,
    #[error(transparent)]
    MustWait(#[from] MustWait),
    #[error(transparent)]
    Database(#[from] sqlx::Error),
}

/// A session that has just been opened.
#[derive(Debug, Serialize)]
pub struct Opened {
    pub key: SessionKey,
    pub user: User,
}

impl Access<'_> {
    /// The answer is the same for a wrong password, a deactivated user and a
    /// username that nobody has.
    pub async fn log_in(&self, username: &str, password: &Password) -> Result<Opened, LoginError> {
        let attempt = self.checks.attempts.start(Tried::username(username)).await?;
        let known = credentials_of(self.pool, username).await?;
        let hash = known.as_ref().map_or(HASH_OF_NOBODY, |known| &known.password_hash);
        let matches = self.checks.hashing.matches(password.as_str(), hash).await;
        let right = known.filter(|known| matches && known.active);
        attempt.ends(right.is_some())?;
        open(self.pool, right.ok_or(LoginError::WrongCredentials)?).await
    }
}

async fn credentials_of(pool: &PgPool, username: &str) -> Result<Option<Credentials>, sqlx::Error> {
    let Ok(username) = Username::parse(username) else { return Ok(None) };
    users::credentials(pool, &username).await
}

async fn open(pool: &PgPool, right: Credentials) -> Result<Opened, LoginError> {
    let mut connection = pool.acquire().await?;
    let key = session::open(&mut connection, right.user_id, &right.password_hash).await?;
    drop(connection);
    let key = key.ok_or(LoginError::WrongCredentials)?;
    let session = session::find(pool, &key).await?.ok_or(LoginError::WrongCredentials)?;
    Ok(Opened { key, user: session.user })
}
