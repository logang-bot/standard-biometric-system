use axum::body::Bytes;
use axum::extract::{FromRequest, Request};
use serde::de::DeserializeOwned;

use super::ApiError;

/// The JSON of a request that can have a secret. What is wrong with it isn't
/// said in the answer or in the log, because it could quote the secret.
pub(super) struct Sent<T>(pub(super) T);

impl<T: DeserializeOwned, S: Send + Sync> FromRequest<S> for Sent<T> {
    type Rejection = ApiError;

    async fn from_request(request: Request, state: &S) -> Result<Self, ApiError> {
        let not_expected = || ApiError::BadRequest("its body isn't the expected one".into());
        let bytes = Bytes::from_request(request, state).await.map_err(|_| not_expected())?;
        serde_json::from_slice(&bytes).map(Self).map_err(|_| not_expected())
    }
}
