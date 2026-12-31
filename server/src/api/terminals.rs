//! The terminals: listing, approving and blocking them.

use axum::Json;
use axum::extract::rejection::{JsonRejection, PathRejection};
use axum::extract::{Path, State};
use serde::Deserialize;

use super::{ApiError, ApiState};
use crate::terminals::{self, ChangeError, InvalidName, Terminal, TerminalName, announce};

impl From<InvalidName> for ApiError {
    fn from(_: InvalidName) -> Self {
        Self::InvalidName
    }
}

impl From<ChangeError> for ApiError {
    fn from(error: ChangeError) -> Self {
        match error {
            ChangeError::NotFound => Self::NotFound,
            ChangeError::StatusChanged => Self::TerminalStatusChanged,
            ChangeError::NameTaken => Self::NameTaken,
            ChangeError::Database(cause) => cause.into(),
        }
    }
}

#[derive(Deserialize)]
pub(super) struct Approval {
    name: String,
}

pub(super) async fn list(State(state): State<ApiState>) -> Result<Json<Vec<Terminal>>, ApiError> {
    Ok(Json(terminals::list(state.pool()?).await?))
}

pub(super) async fn approve(
    State(state): State<ApiState>,
    id: Result<Path<i64>, PathRejection>,
    approval: Result<Json<Approval>, JsonRejection>,
) -> Result<Json<Terminal>, ApiError> {
    let Json(approval) = approval.map_err(|rejection| ApiError::BadRequest(rejection.body_text()))?;
    let name = TerminalName::parse(&approval.name)?;
    let terminal = terminals::approve(state.pool()?, id_in(id)?, &name).await?;
    announce(&state.events, &terminal);
    Ok(Json(terminal))
}

pub(super) async fn block(
    State(state): State<ApiState>,
    id: Result<Path<i64>, PathRejection>,
) -> Result<Json<Terminal>, ApiError> {
    let terminal = terminals::block(state.pool()?, id_in(id)?).await?;
    announce(&state.events, &terminal);
    Ok(Json(terminal))
}

fn id_in(path: Result<Path<i64>, PathRejection>) -> Result<i64, ApiError> {
    path.map(|Path(id)| id).map_err(|_| ApiError::NotFound)
}
