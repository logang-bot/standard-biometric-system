//! The only format of the API's errors:
//! `{"error": {"code": "not_found", "message": "..."}}`.

use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::json;

use crate::database::is_lost_connection;

/// `code` is stable, and the application chooses the Spanish text from it.
#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("this page may not use the API")]
    ForbiddenOrigin,
    #[error("there is nothing at this address")]
    NotFound,
    #[error("the request is not valid: {0}")]
    BadRequest(String),
    #[error("the name must have 1 to 60 characters")]
    InvalidName,
    #[error("another approved terminal has this name")]
    NameTaken,
    #[error("the state of the terminal had already changed")]
    TerminalStatusChanged,
    #[error("the database is not connected")]
    DatabaseUnavailable,
    /// The detail goes to the log, never to the client.
    #[error("unexpected error")]
    Internal(String),
}

impl ApiError {
    /// Every code, for the application's test of its texts.
    pub const CODES: [&str; 8] = [
        "forbidden_origin",
        "not_found",
        "bad_request",
        "invalid_name",
        "name_taken",
        "terminal_status_changed",
        "database_unavailable",
        "internal",
    ];

    fn status_and_code(&self) -> (StatusCode, &'static str) {
        match self {
            Self::ForbiddenOrigin => (StatusCode::FORBIDDEN, "forbidden_origin"),
            Self::NotFound => (StatusCode::NOT_FOUND, "not_found"),
            Self::BadRequest(_) => (StatusCode::BAD_REQUEST, "bad_request"),
            Self::InvalidName => (StatusCode::BAD_REQUEST, "invalid_name"),
            Self::NameTaken => (StatusCode::CONFLICT, "name_taken"),
            Self::TerminalStatusChanged => (StatusCode::CONFLICT, "terminal_status_changed"),
            Self::DatabaseUnavailable => (StatusCode::SERVICE_UNAVAILABLE, "database_unavailable"),
            Self::Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "internal"),
        }
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        if is_lost_connection(&error) { Self::DatabaseUnavailable } else { Self::Internal(error.to_string()) }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        if let Self::Internal(detail) = &self {
            tracing::error!(detail, "unexpected error in a request");
        }
        let (status, code) = self.status_and_code();
        (status, Json(json!({ "error": { "code": code, "message": self.to_string() } }))).into_response()
    }
}

pub(super) async fn not_found() -> ApiError {
    ApiError::NotFound
}
