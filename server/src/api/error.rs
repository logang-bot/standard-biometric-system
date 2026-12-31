//! The only format of the API's errors:
//! `{"error": {"code": "not_found", "message": "..."}}`.

use axum::Json;
use axum::response::{IntoResponse, Response};
use serde_json::json;

use super::code::{self, Code};
use crate::access::{InvalidPassword, MustWait};
use crate::database::is_lost_connection;
use crate::name::InvalidName;
use crate::users::InvalidUsername;

#[derive(Debug)]
pub enum ApiError {
    Refused(Code),
    BadRequest(String),
    /// The detail goes to the log, never to the client.
    Internal(String),
}

impl ApiError {
    fn code(&self) -> Code {
        match self {
            Self::Refused(code) => *code,
            Self::BadRequest(_) => code::BAD_REQUEST,
            Self::Internal(_) => code::INTERNAL,
        }
    }

    fn message(&self) -> String {
        match self {
            Self::BadRequest(detail) => format!("{}: {detail}", code::BAD_REQUEST.message),
            _ => self.code().message.to_owned(),
        }
    }
}

impl From<Code> for ApiError {
    fn from(code: Code) -> Self {
        Self::Refused(code)
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        if is_lost_connection(&error) { code::DATABASE_UNAVAILABLE.into() } else { Self::Internal(error.to_string()) }
    }
}

impl From<InvalidName> for ApiError {
    fn from(_: InvalidName) -> Self {
        code::INVALID_NAME.into()
    }
}

impl From<InvalidUsername> for ApiError {
    fn from(_: InvalidUsername) -> Self {
        code::INVALID_USERNAME.into()
    }
}

impl From<InvalidPassword> for ApiError {
    fn from(_: InvalidPassword) -> Self {
        code::INVALID_PASSWORD.into()
    }
}

impl From<MustWait> for ApiError {
    fn from(_: MustWait) -> Self {
        code::TOO_MANY_ATTEMPTS.into()
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        if let Self::Internal(detail) = &self {
            tracing::error!(detail, "unexpected error in a request");
        }
        let (code, message) = (self.code(), self.message());
        (code.status, Json(json!({ "error": { "code": code.name, "message": message } }))).into_response()
    }
}

pub(super) async fn not_found() -> ApiError {
    code::NOT_FOUND.into()
}
