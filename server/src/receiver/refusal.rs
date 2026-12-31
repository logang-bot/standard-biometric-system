use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};

use crate::database::is_lost_connection;

/// Why a message is refused. The terminal only gets the status and `ERROR`, so
/// that it sends the message again.
#[derive(Debug, thiserror::Error)]
pub(super) enum Refusal {
    #[error("there is nothing at this address")]
    NotFound,
    #[error("the serial number is missing or not valid")]
    InvalidSerialNumber,
    #[error("the terminal is not approved")]
    NotApproved,
    #[error("the message did not arrive whole")]
    Interrupted,
    #[error("the upload is too large")]
    TooLarge,
    #[error("the database is not connected")]
    DatabaseUnavailable,
    #[error("unexpected error: {0}")]
    Internal(sqlx::Error),
}

impl Refusal {
    fn status(&self) -> StatusCode {
        match self {
            Self::NotFound => StatusCode::NOT_FOUND,
            Self::InvalidSerialNumber | Self::Interrupted => StatusCode::BAD_REQUEST,
            Self::NotApproved => StatusCode::FORBIDDEN,
            Self::TooLarge => StatusCode::PAYLOAD_TOO_LARGE,
            Self::DatabaseUnavailable => StatusCode::SERVICE_UNAVAILABLE,
            Self::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl From<sqlx::Error> for Refusal {
    fn from(error: sqlx::Error) -> Self {
        if is_lost_connection(&error) { Self::DatabaseUnavailable } else { Self::Internal(error) }
    }
}

impl IntoResponse for Refusal {
    fn into_response(self) -> Response {
        if let Self::Internal(error) = &self {
            tracing::error!(%error, "a terminal's message could not be saved");
        }
        (self.status(), "ERROR").into_response()
    }
}

pub(super) async fn not_found() -> Refusal {
    Refusal::NotFound
}
