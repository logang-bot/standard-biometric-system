//! What is decided once for the whole company. Only for admins.

use axum::extract::State;
use axum::{Extension, Json};
use serde::{Deserialize, Serialize};

use super::sent::Sent;
use super::{ApiError, ApiState};
use crate::access::Session;
use crate::installation::{self, CompanyName};

#[derive(Serialize, Deserialize)]
pub(super) struct Company {
    name: String,
}

pub(super) async fn company(State(state): State<ApiState>) -> Result<Json<Company>, ApiError> {
    Ok(Json(Company { name: installation::company_name(state.pool()?).await? }))
}

pub(super) async fn rename(
    State(state): State<ApiState>,
    Extension(open): Extension<Session>,
    Sent(company): Sent<Company>,
) -> Result<Json<Company>, ApiError> {
    let name = CompanyName::parse(&company.name)?;
    installation::rename_company(&state.actor(&open)?, &name).await?;
    Ok(Json(Company { name: name.as_str().to_owned() }))
}
