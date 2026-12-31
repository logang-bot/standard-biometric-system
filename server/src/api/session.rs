//! Logging in and out, and the password of whoever is logged in.

use axum::extract::State;
use axum::http::StatusCode;
use axum::{Extension, Json};
use serde::Deserialize;

use super::sent::Sent;
use super::{ApiError, ApiState, code};
use crate::access::{LoginError, Opened, Password, PasswordChange, PasswordError, Session, session};
use crate::users::{self, User};

impl From<LoginError> for ApiError {
    fn from(error: LoginError) -> Self {
        match error {
            LoginError::WrongCredentials => code::WRONG_CREDENTIALS.into(),
            LoginError::MustWait(cause) => cause.into(),
            LoginError::Database(cause) => cause.into(),
        }
    }
}

impl From<PasswordError> for ApiError {
    fn from(error: PasswordError) -> Self {
        match error {
            PasswordError::CurrentPasswordMissing => Self::BadRequest("currentPassword is needed".into()),
            PasswordError::WrongPassword => code::WRONG_PASSWORD.into(),
            PasswordError::SamePassword => code::SAME_PASSWORD.into(),
            PasswordError::InvalidPassword(cause) => cause.into(),
            PasswordError::MustWait(cause) => cause.into(),
            PasswordError::Database(cause) => cause.into(),
        }
    }
}

#[derive(Deserialize)]
pub(super) struct Credentials {
    username: String,
    password: Password,
}

/// The log says who logged in by their number. When it is refused it doesn't
/// say what was written, because people write their password as the username.
pub(super) async fn log_in(
    State(state): State<ApiState>,
    Sent(Credentials { username, password }): Sent<Credentials>,
) -> Result<Json<Opened>, ApiError> {
    let opened = state.access()?.log_in(&username, &password).await.inspect_err(log_refusal)?;
    tracing::info!(user_id = opened.user.id, "logged in");
    Ok(Json(opened))
}

fn log_refusal(error: &LoginError) {
    match error {
        LoginError::WrongCredentials => tracing::warn!("a login was refused"),
        LoginError::MustWait(_) => tracing::warn!("a login was refused after too many wrong ones in a row"),
        LoginError::Database(_) => {}
    }
}

pub(super) async fn log_out(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
) -> Result<StatusCode, ApiError> {
    session::end(state.pool()?, open.id).await?;
    tracing::info!(user_id = open.user.id, "logged out");
    users::notify(&state.events, open.user.id);
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct NewPassword {
    current_password: Option<Password>,
    new_password: Password,
}

pub(super) async fn change_password(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    Sent(sent): Sent<NewPassword>,
) -> Result<Json<User>, ApiError> {
    let change = PasswordChange { current: sent.current_password, new: sent.new_password };
    let user = state.access()?.change_own_password(&open, change).await?;
    users::announce(&state.events, &user);
    Ok(Json(user))
}
