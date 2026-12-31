//! The users: listing, creating and changing them. Only for admins.

use axum::extract::State;
use axum::{Extension, Json};
use serde::Deserialize;

use super::id_in_path::IdInPath;
use super::sent::Sent;
use super::{ApiError, ApiState, code};
use crate::access::{Password, Session};
use crate::users::{self, Changed, NewUser, PersonName, Role, User, UserChanges, UserError, Username};

impl From<UserError> for ApiError {
    fn from(error: UserError) -> Self {
        match error {
            UserError::NotFound => code::NOT_FOUND.into(),
            UserError::UsernameTaken => code::USERNAME_TAKEN.into(),
            UserError::LastAdmin => code::LAST_ADMIN.into(),
            UserError::OwnPassword => Self::BadRequest(error.to_string()),
            UserError::Database(cause) => cause.into(),
        }
    }
}

pub(super) async fn list(State(state): State<ApiState>) -> Result<Json<Vec<User>>, ApiError> {
    Ok(Json(users::list(state.pool()?).await?))
}

#[derive(Deserialize)]
pub(super) struct NewUserForm {
    name: String,
    username: String,
    role: Role,
    password: Password,
}

pub(super) async fn create(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    Sent(form): Sent<NewUserForm>,
) -> Result<Json<User>, ApiError> {
    let (name, username) = (PersonName::parse(&form.name)?, Username::parse(&form.username)?);
    let password_hash = state.checks.hashing.hash(form.password.chosen()?.as_str()).await;
    let new = NewUser { name, username, role: form.role, password_hash };
    let user = users::create(&state.actor(&open)?, &new).await?;
    users::announce(&state.events, &user);
    Ok(Json(user))
}

/// What is left out stays as it is.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Changes {
    name: Option<String>,
    username: Option<String>,
    role: Option<Role>,
    active: Option<bool>,
}

impl TryFrom<Changes> for UserChanges {
    type Error = ApiError;

    fn try_from(changes: Changes) -> Result<Self, ApiError> {
        let name = changes.name.as_deref().map(PersonName::parse).transpose()?;
        let username = changes.username.as_deref().map(Username::parse).transpose()?;
        Ok(Self { name, username, role: changes.role, active: changes.active })
    }
}

pub(super) async fn change(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    IdInPath(id): IdInPath,
    Sent(changes): Sent<Changes>,
) -> Result<Json<User>, ApiError> {
    let Changed { user, has_changed } = users::change(&state.actor(&open)?, id, &changes.try_into()?).await?;
    if has_changed {
        users::announce(&state.events, &user);
    }
    Ok(Json(user))
}

#[derive(Deserialize)]
pub(super) struct TemporaryPassword {
    password: Password,
}

pub(super) async fn give_temporary_password(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    IdInPath(id): IdInPath,
    Sent(TemporaryPassword { password }): Sent<TemporaryPassword>,
) -> Result<Json<User>, ApiError> {
    let hash = state.checks.hashing.hash(password.chosen()?.as_str()).await;
    let user = users::give_temporary_password(&state.actor(&open)?, id, &hash).await?;
    users::announce(&state.events, &user);
    Ok(Json(user))
}
