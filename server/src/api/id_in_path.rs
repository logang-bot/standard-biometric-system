use axum::extract::{FromRequestParts, Path};
use axum::http::request::Parts;

use super::{ApiError, code};

/// The number in an address such as `/api/users/7`. With anything else there,
/// the address doesn't exist.
pub(super) struct IdInPath(pub(super) i64);

impl<S: Send + Sync> FromRequestParts<S> for IdInPath {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, ApiError> {
        let id = Path::<i64>::from_request_parts(parts, state).await;
        id.map(|Path(id)| Self(id)).map_err(|_| code::NOT_FOUND.into())
    }
}
