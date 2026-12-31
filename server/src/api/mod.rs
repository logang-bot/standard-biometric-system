//! The HTTP API.

mod access;
mod error;
mod events_ws;
mod health;
mod punches;
mod terminals;

use std::time::Duration;

use axum::Router;
use axum::extract::Request;
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{get, post};
use sqlx::PgPool;

use crate::database::Database;
use crate::events::EventBus;

pub use access::allowed_origins;
pub use error::ApiError;

#[derive(Clone)]
pub struct ApiState {
    pub database: Database,
    pub events: EventBus,
    pub ping_every: Duration,
    pub allowed_origins: Vec<&'static str>,
}

impl ApiState {
    pub fn pool(&self) -> Result<&PgPool, ApiError> {
        self.database.pool().ok_or(ApiError::DatabaseUnavailable)
    }
}

pub fn router(state: ApiState) -> Router {
    router_with(Router::new(), state)
}

/// The API plus other routes, which get the same access rules and errors.
pub fn router_with(others: Router<ApiState>, state: ApiState) -> Router {
    let cors = access::cors(&state.allowed_origins);
    endpoints()
        .merge(others)
        .fallback(error::not_found)
        .method_not_allowed_fallback(error::not_found)
        .layer(middleware::from_fn_with_state(state.clone(), access::only_this_application))
        .layer(cors)
        .layer(middleware::from_fn(log_request))
        .with_state(state)
}

fn endpoints() -> Router<ApiState> {
    Router::new()
        .route("/api/health", get(health::health))
        .route("/api/events", get(events_ws::events))
        .route("/api/punches", get(punches::punches))
        .route("/api/terminals", get(terminals::list))
        .route("/api/terminals/{id}/approve", post(terminals::approve))
        .route("/api/terminals/{id}/block", post(terminals::block))
}

/// Leaves out the query, which later can have personal data.
async fn log_request(request: Request, next: Next) -> Response {
    let method = request.method().clone();
    let path = request.uri().path().to_owned();
    let response = next.run(request).await;
    tracing::info!(%method, %path, status = response.status().as_u16(), "request");
    response
}
