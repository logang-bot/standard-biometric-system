//! What an admin does to the users. Each change is saved with its record.

use serde_json::{Value, json};
use sqlx::PgTransaction;

use super::user::with_user_columns;
use super::{PersonName, Role, User, UserError, Username, store};
use crate::access::session;
use crate::activity::{Action, Actor, Change, Record, record};

const ONE_CHANGE_AT_A_TIME: i64 = 8082;

pub struct NewUser {
    pub name: PersonName,
    pub username: Username,
    pub role: Role,
    pub password_hash: String,
}

/// What is left out stays as it is.
#[derive(Default)]
pub struct UserChanges {
    pub name: Option<PersonName>,
    pub username: Option<Username>,
    pub role: Option<Role>,
    pub active: Option<bool>,
}

/// A user after a request to change them, which may have changed nothing.
#[derive(Debug)]
pub struct Changed {
    pub user: User,
    pub has_changed: bool,
}

/// Adds a user whose password is temporary.
pub async fn create(actor: &Actor<'_>, new: &NewUser) -> Result<User, UserError> {
    let mut transaction = actor.pool.begin().await?;
    lock(&mut transaction).await?;
    let user = insert(&mut transaction, new, true).await?;
    let change = Change::to(what_is_recorded(&user));
    record(&mut transaction, actor.user_id, about(&user, Action::UserCreated, change)).await?;
    transaction.commit().await?;
    Ok(user)
}

/// Changes the users one after another, so that two admins can't remove each
/// other at once.
pub(crate) async fn lock(transaction: &mut PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let lock = sqlx::query("SELECT pg_advisory_xact_lock($1)").bind(ONE_CHANGE_AT_A_TIME);
    lock.execute(&mut **transaction).await.map(drop)
}

/// `is_temporary` says whether they have to choose their own password.
pub(crate) async fn insert(
    transaction: &mut PgTransaction<'_>,
    new: &NewUser,
    is_temporary: bool,
) -> Result<User, sqlx::Error> {
    let insert = with_user_columns!(
        "INSERT INTO users (username, name, role, password_hash, password_is_temporary)
         VALUES ($1, $2, $3, $4, $5) RETURNING",
        ""
    );
    let query = sqlx::query_as(insert).bind(new.username.as_str()).bind(new.name.as_str());
    query.bind(new.role).bind(&new.password_hash).bind(is_temporary).fetch_one(&mut **transaction).await
}

/// What the history keeps of a user.
fn what_is_recorded(user: &User) -> Value {
    json!({ "name": user.name, "username": user.username, "role": user.role, "active": user.active })
}

fn about(user: &User, action: Action, change: Change) -> Record<'_> {
    Record { action, subject: Some(&user.name), change }
}

/// Corrects a user, or takes away their access and gives it back.
pub async fn change(actor: &Actor<'_>, id: i64, changes: &UserChanges) -> Result<Changed, UserError> {
    let mut transaction = actor.pool.begin().await?;
    lock(&mut transaction).await?;
    let before = existing(&mut transaction, id).await?;
    let user = update(&mut transaction, id, changes).await?;
    let has_changed = user != before;
    if has_changed {
        finish_change(&mut transaction, actor.user_id, [&before, &user]).await?;
    }
    transaction.commit().await?;
    Ok(Changed { user, has_changed })
}

async fn existing(transaction: &mut PgTransaction<'_>, id: i64) -> Result<User, UserError> {
    let by_id = with_user_columns!("SELECT", "FROM users WHERE id = $1");
    sqlx::query_as(by_id).bind(id).fetch_optional(&mut **transaction).await?.ok_or(UserError::NotFound)
}

async fn update(transaction: &mut PgTransaction<'_>, id: i64, changes: &UserChanges) -> Result<User, sqlx::Error> {
    let update = with_user_columns!(
        "UPDATE users SET name = COALESCE($2, name), username = COALESCE($3, username),
            role = COALESCE($4, role), active = COALESCE($5, active)
         WHERE id = $1 RETURNING",
        ""
    );
    let query = sqlx::query_as(update).bind(id).bind(changes.name.as_ref().map(PersonName::as_str));
    let query = query.bind(changes.username.as_ref().map(Username::as_str)).bind(changes.role);
    query.bind(changes.active).fetch_one(&mut **transaction).await
}

async fn finish_change(
    transaction: &mut PgTransaction<'_>,
    actor_id: i64,
    [before, after]: [&User; 2],
) -> Result<(), UserError> {
    keep_an_admin(transaction).await?;
    let change = Change::between(&what_is_recorded(before), &what_is_recorded(after));
    record(transaction, actor_id, about(after, action_between(before, after), change)).await?;
    Ok(end_sessions_if_deactivated(transaction, after).await?)
}

async fn keep_an_admin(transaction: &mut PgTransaction<'_>) -> Result<(), UserError> {
    if store::has_active_admin(&mut **transaction).await? { Ok(()) } else { Err(UserError::LastAdmin) }
}

fn action_between(before: &User, after: &User) -> Action {
    match (before.active, after.active) {
        (true, false) => Action::UserDeactivated,
        (false, true) => Action::UserReactivated,
        _ => Action::UserEdited,
    }
}

async fn end_sessions_if_deactivated(transaction: &mut PgTransaction<'_>, user: &User) -> Result<(), sqlx::Error> {
    if user.active { Ok(()) } else { session::end_all_of(transaction, user.id, None).await }
}

/// The earlier password stops working at once, and the user has to choose
/// their own the next time.
pub async fn give_temporary_password(actor: &Actor<'_>, id: i64, password_hash: &str) -> Result<User, UserError> {
    refuse_own_password(actor, id)?;
    let mut transaction = actor.pool.begin().await?;
    lock(&mut transaction).await?;
    let user = set_temporary_password(&mut transaction, id, password_hash).await?;
    session::end_all_of(&mut transaction, id, None).await?;
    let given = about(&user, Action::TemporaryPasswordGiven, Change::default());
    record(&mut transaction, actor.user_id, given).await?;
    transaction.commit().await?;
    Ok(user)
}

fn refuse_own_password(actor: &Actor<'_>, id: i64) -> Result<(), UserError> {
    if id == actor.user_id { Err(UserError::OwnPassword) } else { Ok(()) }
}

async fn set_temporary_password(
    transaction: &mut PgTransaction<'_>,
    id: i64,
    password_hash: &str,
) -> Result<User, UserError> {
    let update = with_user_columns!(
        "UPDATE users SET password_hash = $2, password_is_temporary = true WHERE id = $1 RETURNING",
        ""
    );
    let query = sqlx::query_as(update).bind(id).bind(password_hash);
    query.fetch_optional(&mut **transaction).await?.ok_or(UserError::NotFound)
}
