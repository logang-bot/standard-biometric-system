use sqlx::{PgPool, PgTransaction};

use super::own_password::record_without_values;
use super::{Access, ChosenPassword, MustWait, Opened, OpenedWithCode, RecoveryCode, SessionKey, Tried, session};
use crate::activity::Action;
use crate::installation;
use crate::users::{self, Role, User, Username};

#[derive(Debug, thiserror::Error)]
pub enum RecoveryError {
    #[error("the recovery code is wrong or was already used")]
    WrongCode,
    #[error("this username is not of an active admin")]
    NotAnAdmin,
    #[error(transparent)]
    MustWait(#[from] MustWait),
    #[error(transparent)]
    Database(#[from] sqlx::Error),
}

pub struct Recovery {
    pub code: RecoveryCode,
    pub username: String,
    pub password: ChosenPassword,
}

impl Access<'_> {
    /// Gives an admin a new password. The code is checked first, so that
    /// nobody learns which usernames exist without it.
    pub async fn recover(&self, recovery: &Recovery) -> Result<OpenedWithCode, RecoveryError> {
        let checked = self.check_code(&recovery.code).await?;
        let admin = active_admin(self.pool, &recovery.username).await?.ok_or(RecoveryError::NotAnAdmin)?;
        let recovery_code = RecoveryCode::create();
        let code_hash = self.checks.hashing.hash(recovery_code.as_str()).await;
        let password_hash = self.hash_of(&recovery.password).await;
        let replacement = Replacement { codes: [checked, code_hash], password_hash };
        let opened = save(self.pool, &admin, &replacement).await?;
        Ok(OpenedWithCode { opened, recovery_code })
    }

    async fn check_code(&self, code: &RecoveryCode) -> Result<String, RecoveryError> {
        let attempt = self.checks.attempts.start(Tried::RecoveryCode).await?;
        let hash = installation::recovery_code_hash(self.pool).await?.unwrap_or_default();
        let is_right = attempt.ends(self.checks.hashing.matches(code.as_str(), &hash).await)?;
        if is_right { Ok(hash) } else { Err(RecoveryError::WrongCode) }
    }
}

async fn active_admin(pool: &PgPool, username: &str) -> Result<Option<User>, sqlx::Error> {
    let Ok(username) = Username::parse(username) else { return Ok(None) };
    let user = users::find(pool, &username).await?;
    Ok(user.filter(|user| user.active && user.role == Role::Admin))
}

struct Replacement {
    /// The one that was checked, and the new one.
    codes: [String; 2],
    password_hash: String,
}

/// Only one of two people who use the code at once gets in.
async fn save(pool: &PgPool, admin: &User, new: &Replacement) -> Result<Opened, RecoveryError> {
    let mut transaction = pool.begin().await?;
    if !installation::replace_recovery_code(&mut *transaction, &new.codes).await? {
        return Err(RecoveryError::WrongCode);
    }
    let recovered = users::recover_password(&mut transaction, admin.id, &new.password_hash).await?;
    let user = recovered.ok_or(RecoveryError::NotAnAdmin)?;
    record_without_values(&mut transaction, &user, Action::PasswordRecovered).await?;
    let key = replace_sessions(&mut transaction, user.id, &new.password_hash).await?;
    transaction.commit().await?;
    Ok(Opened { key, user })
}

async fn replace_sessions(
    transaction: &mut PgTransaction<'_>,
    user_id: i64,
    password_hash: &str,
) -> Result<SessionKey, sqlx::Error> {
    session::end_all_of(transaction, user_id, None).await?;
    let key = session::open(transaction, user_id, password_hash).await?;
    Ok(key.expect("the password has just been saved"))
}
