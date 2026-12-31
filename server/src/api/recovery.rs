//! Getting back in with the recovery code, and creating another one.

use axum::extract::State;
use axum::{Extension, Json};
use serde::Deserialize;
use serde_json::{Value, json};

use super::sent::Sent;
use super::setup::with_code;
use super::{ApiError, ApiState, code};
use crate::access::{Password, Recovery, RecoveryCode, RecoveryError, Session};
use crate::users;

impl From<RecoveryError> for ApiError {
    fn from(error: RecoveryError) -> Self {
        match error {
            RecoveryError::WrongCode => code::WRONG_RECOVERY_CODE.into(),
            RecoveryError::NotAnAdmin => code::NOT_AN_ADMIN.into(),
            RecoveryError::MustWait(cause) => cause.into(),
            RecoveryError::Database(cause) => cause.into(),
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Form {
    code: RecoveryCode,
    username: String,
    new_password: Password,
}

pub(super) async fn recover(State(state): State<ApiState>, Sent(form): Sent<Form>) -> Result<Json<Value>, ApiError> {
    let Form { code, username, new_password } = form;
    let recovery = Recovery { code, username, password: new_password.chosen()? };
    let recovered = state.access()?.recover(&recovery).await.inspect_err(log_refusal)?;
    tracing::info!(user_id = recovered.opened.user.id, "a password was recovered with the code");
    users::announce(&state.events, &recovered.opened.user);
    Ok(Json(with_code(&recovered)))
}

fn log_refusal(error: &RecoveryError) {
    if !matches!(error, RecoveryError::Database(_)) {
        tracing::warn!("a recovery was refused: {error}");
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Confirmation {
    current_password: Password,
}

pub(super) async fn create_another(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    Sent(confirmation): Sent<Confirmation>,
) -> Result<Json<Value>, ApiError> {
    let code = state.access()?.create_another_code(&open.user, &confirmation.current_password).await?;
    Ok(Json(json!({ "recoveryCode": code.grouped() })))
}
