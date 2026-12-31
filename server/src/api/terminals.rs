//! The terminals: listing, approving and blocking them.

use axum::extract::State;
use axum::extract::rejection::JsonRejection;
use axum::{Extension, Json};
use serde::Deserialize;

use super::id_in_path::IdInPath;
use super::{ApiError, ApiState, code};
use crate::access::Session;
use crate::terminals::{self, ChangeError, Terminal, TerminalName, announce};

impl From<ChangeError> for ApiError {
    fn from(error: ChangeError) -> Self {
        match error {
            ChangeError::NotFound => code::NOT_FOUND.into(),
            ChangeError::StatusChanged => code::TERMINAL_STATUS_CHANGED.into(),
            ChangeError::NameTaken => code::NAME_TAKEN.into(),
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
    Extension(open): Extension<Session>,
    IdInPath(id): IdInPath,
    approval: Result<Json<Approval>, JsonRejection>,
) -> Result<Json<Terminal>, ApiError> {
    let Json(approval) = approval.map_err(|rejection| ApiError::BadRequest(rejection.body_text()))?;
    let name = TerminalName::parse(&approval.name)?;
    let terminal = terminals::approve(&state.actor(&open)?, id, &name).await?;
    announce(&state.events, &terminal);
    Ok(Json(terminal))
}

pub(super) async fn block(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    IdInPath(id): IdInPath,
) -> Result<Json<Terminal>, ApiError> {
    let terminal = terminals::block(&state.actor(&open)?, id).await?;
    announce(&state.events, &terminal);
    Ok(Json(terminal))
}
