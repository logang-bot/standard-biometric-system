//! The first-time setup, while there is no active admin.

use axum::Json;
use axum::extract::State;
use serde::Deserialize;
use serde_json::{Value, json};

use super::sent::Sent;
use super::{ApiError, ApiState, code};
use crate::access::{FirstSetup, OpenedWithCode, Password, SetupError, is_setup_needed};
use crate::installation::CompanyName;
use crate::users::{self, PersonName, Username};

impl From<SetupError> for ApiError {
    fn from(error: SetupError) -> Self {
        match error {
            SetupError::AlreadyDone => code::SETUP_DONE.into(),
            SetupError::User(cause) => cause.into(),
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Form {
    company_name: String,
    name: String,
    username: String,
    password: Password,
}

impl TryFrom<Form> for FirstSetup {
    type Error = ApiError;

    fn try_from(form: Form) -> Result<Self, ApiError> {
        Ok(Self {
            company: CompanyName::parse(&form.company_name)?,
            name: PersonName::parse(&form.name)?,
            username: Username::parse(&form.username)?,
            password: form.password.chosen()?,
        })
    }
}

pub(super) async fn is_needed(State(state): State<ApiState>) -> Result<Json<Value>, ApiError> {
    Ok(Json(json!({ "needed": is_setup_needed(state.pool()?).await? })))
}

pub(super) async fn set_up(State(state): State<ApiState>, Sent(form): Sent<Form>) -> Result<Json<Value>, ApiError> {
    let done = state.access()?.set_up(form.try_into()?).await?;
    tracing::info!(user_id = done.opened.user.id, "the setup was done");
    users::announce(&state.events, &done.opened.user);
    Ok(Json(with_code(&done)))
}

/// The code is written in groups, as it has to be shown.
pub(super) fn with_code(OpenedWithCode { opened, recovery_code }: &OpenedWithCode) -> Value {
    json!({ "key": opened.key, "user": opened.user, "recoveryCode": recovery_code.grouped() })
}
