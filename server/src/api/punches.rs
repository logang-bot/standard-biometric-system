//! The punches, one day at a time.

use axum::Json;
use axum::extract::rejection::QueryRejection;
use axum::extract::{Query, State};
use chrono::NaiveDate;
use serde::Deserialize;

use super::{ApiError, ApiState};
use crate::punches::{DayOfPunches, of_day, of_last_day_before, of_today};

#[derive(Deserialize)]
pub(super) struct Which {
    day: Option<NaiveDate>,
    before: Option<NaiveDate>,
}

pub(super) async fn punches(
    State(state): State<ApiState>,
    which: Result<Query<Which>, QueryRejection>,
) -> Result<Json<DayOfPunches>, ApiError> {
    let Query(which) = which.map_err(|rejection| ApiError::BadRequest(rejection.body_text()))?;
    let pool = state.pool()?;
    Ok(Json(match (which.day, which.before) {
        (None, None) => of_today(pool).await?,
        (Some(day), None) => of_day(pool, day).await?,
        (None, Some(day)) => of_last_day_before(pool, day).await?,
        (Some(_), Some(_)) => return Err(ApiError::BadRequest("day and before can't go together".into())),
    }))
}
