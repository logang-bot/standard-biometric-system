//! What there is only one of: the company, and the code that lets its admins
//! back in.

use serde_json::json;
use sqlx::{PgExecutor, PgPool};

use crate::activity::{Action, Actor, Change, Record, record};
use crate::name::Name;

pub type CompanyName = Name<100>;

/// Both are written by the setup, also when it is done again.
pub(crate) async fn save(
    executor: impl PgExecutor<'_>,
    company: &CompanyName,
    code_hash: &str,
) -> Result<(), sqlx::Error> {
    let save = "INSERT INTO installation (company_name, recovery_code_hash) VALUES ($1, $2)
        ON CONFLICT (only_row) DO UPDATE
        SET company_name = excluded.company_name, recovery_code_hash = excluded.recovery_code_hash";
    sqlx::query(save).bind(company.as_str()).bind(code_hash).execute(executor).await.map(drop)
}

/// Fails if the setup was never done, because then nobody can ask for it.
pub async fn company_name(executor: impl PgExecutor<'_>) -> Result<String, sqlx::Error> {
    sqlx::query_scalar("SELECT company_name FROM installation").fetch_one(executor).await
}

/// Saving the name that it already has changes nothing.
pub async fn rename_company(actor: &Actor<'_>, name: &CompanyName) -> Result<(), sqlx::Error> {
    let mut transaction = actor.pool.begin().await?;
    let before = "SELECT company_name FROM installation FOR UPDATE";
    let before: String = sqlx::query_scalar(before).fetch_one(&mut *transaction).await?;
    if before != name.as_str() {
        let rename = sqlx::query("UPDATE installation SET company_name = $1").bind(name.as_str());
        rename.execute(&mut *transaction).await?;
        record(&mut transaction, actor.user_id, renamed(&before, name.as_str())).await?;
    }
    transaction.commit().await
}

fn renamed<'a>(before: &str, after: &'a str) -> Record<'a> {
    let change = Change::between(&json!({ "name": before }), &json!({ "name": after }));
    Record { action: Action::CompanyRenamed, subject: Some(after), change }
}

pub(crate) async fn recovery_code_hash(pool: &PgPool) -> Result<Option<String>, sqlx::Error> {
    sqlx::query_scalar("SELECT recovery_code_hash FROM installation").fetch_optional(pool).await
}

/// Returns whether the code was still the one that had been checked, because
/// two people can use it at once.
pub(crate) async fn replace_recovery_code(
    executor: impl PgExecutor<'_>,
    [checked, new]: &[String; 2],
) -> Result<bool, sqlx::Error> {
    let replace = "UPDATE installation SET recovery_code_hash = $2 WHERE recovery_code_hash = $1";
    let replaced = sqlx::query(replace).bind(checked).bind(new).execute(executor).await?;
    Ok(replaced.rows_affected() == 1)
}

pub(crate) async fn set_recovery_code(executor: impl PgExecutor<'_>, hash: &str) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE installation SET recovery_code_hash = $1").bind(hash).execute(executor).await.map(drop)
}
