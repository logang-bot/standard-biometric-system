//! The only format of the API's errors:
//! `{"error": {"code": "not_found", "message": "..."}}`.

use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::json;

/// `code` is stable, and the application chooses the Spanish text from it.
#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("this page may not use the API")]
    ForbiddenOrigin,
    #[error("there is nothing at this address")]
    NotFound,
    #[error("the request is not valid: {0}")]
    BadRequest(String),
    #[error("the database is not connected")]
    DatabaseUnavailable,
    /// The detail goes to the log, never to the client.
    #[error("unexpected error")]
    Internal(String),
}

impl ApiError {
    /// Every code, for the application's test of its texts.
    pub const CODES: [&str; 5] =
        ["forbidden_origin", "not_found", "bad_request", "database_unavailable", "internal"];

    fn status_and_code(&self) -> (StatusCode, &'static str) {
        match self {
            Self::ForbiddenOrigin => (StatusCode::FORBIDDEN, "forbidden_origin"),
            Self::NotFound => (StatusCode::NOT_FOUND, "not_found"),
            Self::BadRequest(_) => (StatusCode::BAD_REQUEST, "bad_request"),
            Self::DatabaseUnavailable => (StatusCode::SERVICE_UNAVAILABLE, "database_unavailable"),
            Self::Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "internal"),
        }
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        Self::Internal(error.to_string())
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
