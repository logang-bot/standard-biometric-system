use serde_json::json;
use sqlx::{PgExecutor, PgPool, PgTransaction};

use super::{Access, ChosenPassword, Opened, RecoveryCode, session};
use crate::activity::{Action, Change, Record, record};
use crate::installation::{self, CompanyName};
use crate::users::{self, NewUser, PersonName, Role, User, UserError, Username};

#[derive(Debug, thiserror::Error)]
pub enum SetupError {
    #[error("there is already an admin")]
    AlreadyDone,
    #[error(transparent)]
    User(#[from] UserError),
}

impl From<sqlx::Error> for SetupError {
    fn from(error: sqlx::Error) -> Self {
        Self::User(error.into())
    }
}

pub struct FirstSetup {
    pub company: CompanyName,
    pub name: PersonName,
    pub username: Username,
    pub password: ChosenPassword,
}

/// A session, and the code that has to be written down before using it.
#[derive(Debug)]
pub struct OpenedWithCode {
    pub opened: Opened,
    pub recovery_code: RecoveryCode,
}

/// While nobody can administer the system.
pub async fn is_setup_needed(pool: &PgPool) -> Result<bool, sqlx::Error> {
    Ok(!users::has_active_admin(pool).await?)
}

impl Access<'_> {
    /// Saves the company, its first admin and the code, or none of them.
    pub async fn set_up(&self, setup: FirstSetup) -> Result<OpenedWithCode, SetupError> {
        refuse_if_done(self.pool).await?;
        let recovery_code = RecoveryCode::create();
        let code_hash = self.checks.hashing.hash(recovery_code.as_str()).await;
        let password_hash = self.hash_of(&setup.password).await;
        let FirstSetup { company, name, username, .. } = setup;
        let admin = NewUser { name, username, role: Role::Admin, password_hash };
        let opened = save(self.pool, &Installation { company, code_hash, admin }).await?;
        Ok(OpenedWithCode { opened, recovery_code })
    }
}

async fn refuse_if_done(executor: impl PgExecutor<'_>) -> Result<(), SetupError> {
    if users::has_active_admin(executor).await? { Err(SetupError::AlreadyDone) } else { Ok(()) }
}

struct Installation {
    company: CompanyName,
    code_hash: String,
    admin: NewUser,
}

/// Looks again once it is alone, because two windows can confirm at once.
async fn save(pool: &PgPool, new: &Installation) -> Result<Opened, SetupError> {
    let mut transaction = pool.begin().await?;
    users::lock(&mut transaction).await?;
    refuse_if_done(&mut *transaction).await?;
    installation::save(&mut *transaction, &new.company, &new.code_hash).await?;
    let user = users::insert(&mut transaction, &new.admin, false).await?;
    record_setup(&mut transaction, &user, new.company.as_str()).await?;
    let key = session::open(&mut transaction, user.id, &new.admin.password_hash).await?;
    transaction.commit().await?;
    Ok(Opened { key: key.expect("the admin has just been created"), user })
}

async fn record_setup(transaction: &mut PgTransaction<'_>, admin: &User, company: &str) -> Result<(), sqlx::Error> {
    let saved = json!({ "companyName": company, "name": admin.name, "username": admin.username, "role": admin.role });
    let done = Record { action: Action::SetupDone, subject: Some(company), change: Change::to(saved) };
    record(transaction, admin.id, done).await
}
