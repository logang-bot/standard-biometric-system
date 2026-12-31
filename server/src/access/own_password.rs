use sqlx::{PgPool, PgTransaction};

use super::{Access, ChosenPassword, InvalidPassword, MustWait, Password, RecoveryCode, Session, Tried, session};
use crate::activity::{Action, Change, Record, record};
use crate::installation;
use crate::users::{self, User};

#[derive(Debug, thiserror::Error)]
pub enum PasswordError {
    #[error("the current password is needed")]
    CurrentPasswordMissing,
    #[error("this isn't the current password")]
    WrongPassword,
    #[error("the new password is the same as the current one")]
    SamePassword,
    #[error(transparent)]
    InvalidPassword(#[from] InvalidPassword),
    #[error(transparent)]
    MustWait(#[from] MustWait),
    #[error(transparent)]
    Database(#[from] sqlx::Error),
}

pub struct PasswordChange {
    /// Not needed for a temporary one, which has just been written.
    pub current: Option<Password>,
    pub new: Password,
}

impl Access<'_> {
    /// Ends the other sessions of the user, and this one goes on.
    pub async fn change_own_password(
        &self,
        session: &Session,
        change: PasswordChange,
    ) -> Result<User, PasswordError> {
        let new = change.new.chosen()?;
        let checked = self.hash_to_replace(&session.user, change.current.as_ref()).await?;
        if self.checks.hashing.matches(new.as_str(), &checked).await {
            return Err(PasswordError::SamePassword);
        }
        let hashes = Replacement { checked, new: self.hash_of(&new).await };
        save_own_password(self.pool, session, &hashes).await
    }

    async fn hash_to_replace(&self, user: &User, current: Option<&Password>) -> Result<String, PasswordError> {
        match current {
            _ if user.password_is_temporary => Ok(users::password_hash(self.pool, user.id).await?),
            Some(current) => self.confirm(user, current).await,
            None => Err(PasswordError::CurrentPasswordMissing),
        }
    }

    /// Makes sure that it is still the user who is in front of the PC. Wrong
    /// ones count for their username, or an open window would allow trying
    /// without limit.
    async fn confirm(&self, user: &User, password: &Password) -> Result<String, PasswordError> {
        let attempt = self.checks.attempts.start(Tried::username(&user.username)).await?;
        let hash = users::password_hash(self.pool, user.id).await?;
        let is_right = attempt.ends(self.checks.hashing.matches(password.as_str(), &hash).await)?;
        if is_right { Ok(hash) } else { Err(PasswordError::WrongPassword) }
    }

    pub(super) async fn hash_of(&self, password: &ChosenPassword) -> String {
        self.checks.hashing.hash(password.as_str()).await
    }

    /// The earlier code stops working.
    pub async fn create_another_code(&self, admin: &User, password: &Password) -> Result<RecoveryCode, PasswordError> {
        self.confirm(admin, password).await?;
        let code = RecoveryCode::create();
        save_code(self.pool, admin.id, &self.checks.hashing.hash(code.as_str()).await).await?;
        Ok(code)
    }
}

struct Replacement {
    checked: String,
    new: String,
}

/// Changes nothing if an admin gave the user another password while this one
/// was being checked.
async fn save_own_password(pool: &PgPool, session: &Session, hashes: &Replacement) -> Result<User, PasswordError> {
    let id = session.user.id;
    let mut transaction = pool.begin().await?;
    if !users::replace_password(&mut transaction, id, [&hashes.checked, &hashes.new]).await? {
        return Err(PasswordError::WrongPassword);
    }
    session::end_all_of(&mut transaction, id, Some(session.id)).await?;
    record_without_values(&mut transaction, &session.user, Action::PasswordChanged).await?;
    transaction.commit().await?;
    Ok(User { password_is_temporary: false, ..session.user.clone() })
}

pub(super) async fn record_without_values(
    transaction: &mut PgTransaction<'_>,
    user: &User,
    action: Action,
) -> Result<(), sqlx::Error> {
    record(transaction, user.id, Record { action, subject: Some(&user.name), change: Change::default() }).await
}

async fn save_code(pool: &PgPool, admin_id: i64, hash: &str) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    installation::set_recovery_code(&mut *transaction, hash).await?;
    let created = Record { action: Action::RecoveryCodeCreated, subject: None, change: Change::default() };
    record(&mut transaction, admin_id, created).await?;
    transaction.commit().await
}
