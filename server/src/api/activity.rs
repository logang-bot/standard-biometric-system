//! The history of changes. Only for admins.

use axum::Json;
use axum::extract::rejection::QueryRejection;
use axum::extract::{Query, State};
use serde::Deserialize;

use super::{ApiError, ApiState};
use crate::activity::{Page, page_before};

#[derive(Deserialize)]
pub(super) struct Which {
    before: Option<i64>,
}

pub(super) async fn page(
    State(state): State<ApiState>,
    which: Result<Query<Which>, QueryRejection>,
) -> Result<Json<Page>, ApiError> {
    let Query(which) = which.map_err(|rejection| ApiError::BadRequest(rejection.body_text()))?;
    Ok(Json(page_before(state.pool()?, which.before).await?))
}
