use axum::Json;
use axum::extract::State;
use serde::Serialize;

use super::ApiState;
use crate::database::DatabaseStatus;

/// Also the data of every `hello` event.
#[derive(Serialize)]
pub(super) struct Health {
    version: &'static str,
    database: DatabaseStatus,
}

impl Health {
    pub(super) fn of(state: &ApiState) -> Self {
        Self { version: crate::VERSION, database: state.database.status() }
    }
}

pub(super) async fn health(State(state): State<ApiState>) -> Json<Health> {
    Json(Health::of(&state))
}
