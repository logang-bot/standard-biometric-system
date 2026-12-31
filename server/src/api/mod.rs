//! The HTTP API.

mod activity;
mod code;
mod company;
mod error;
mod events_ws;
mod guard;
mod health;
mod id_in_path;
mod origin;
mod punches;
mod recovery;
mod sent;
mod session;
mod setup;
mod terminals;
mod users;

use std::sync::Arc;
use std::time::Duration;

use axum::Router;
use axum::extract::Request;
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{delete, get, patch, post, put};
use sqlx::PgPool;

use crate::access::{Access, Checks, Session};
use crate::activity::Actor;
use crate::database::Database;
use crate::events::EventBus;
use guard::{Needs, guarded};

pub use code::{ALL as CODES, Code};
pub use error::ApiError;
pub use origin::allowed_origins;

#[derive(Clone)]
pub struct ApiState {
    pub database: Database,
    pub events: EventBus,
    pub checks: Arc<Checks>,
    pub ping_every: Duration,
    pub allowed_origins: Vec<&'static str>,
}

impl ApiState {
    pub fn pool(&self) -> Result<&PgPool, ApiError> {
        self.database.pool().ok_or(code::DATABASE_UNAVAILABLE.into())
    }

    fn access(&self) -> Result<Access<'_>, ApiError> {
        Ok(Access { pool: self.pool()?, checks: &self.checks })
    }

    fn actor(&self, open: &Session) -> Result<Actor<'_>, ApiError> {
        Ok(Actor { pool: self.pool()?, user_id: open.user.id })
    }
}

pub fn router(state: ApiState) -> Router {
    router_with(Router::new(), state)
}

/// The API plus other routes, which get the same access rules and errors, and
/// need no session.
pub fn router_with(others: Router<ApiState>, state: ApiState) -> Router {
    let cors = origin::cors(&state.allowed_origins);
    open_to_everyone()
        .merge(others)
        .merge(guarded(with_any_password(), Needs::Session, &state))
        .merge(guarded(for_any_user(), Needs::OwnPassword, &state))
        .merge(guarded(for_admins(), Needs::Admin, &state))
        .fallback(error::not_found)
        .method_not_allowed_fallback(error::not_found)
        .layer(middleware::from_fn_with_state(state.clone(), origin::only_this_application))
        .layer(cors)
        .layer(middleware::from_fn(log_request))
        .with_state(state)
}

fn open_to_everyone() -> Router<ApiState> {
    Router::new()
        .route("/api/health", get(health::health))
        .route("/api/events", get(events_ws::events))
        .route("/api/setup", get(setup::is_needed).post(setup::set_up))
        .route("/api/session", post(session::log_in))
        .route("/api/recovery", post(recovery::recover))
}

fn with_any_password() -> Router<ApiState> {
    Router::new()
        .route("/api/session", delete(session::log_out))
        .route("/api/session/password", put(session::change_password))
}

fn for_any_user() -> Router<ApiState> {
    Router::new().route("/api/punches", get(punches::punches)).route("/api/terminals", get(terminals::list))
}

fn for_admins() -> Router<ApiState> {
    Router::new()
        .route("/api/terminals/{id}/approve", post(terminals::approve))
        .route("/api/terminals/{id}/block", post(terminals::block))
        .route("/api/users", get(users::list).post(users::create))
        .route("/api/users/{id}", patch(users::change))
        .route("/api/users/{id}/password", put(users::give_temporary_password))
        .route("/api/activity", get(activity::page))
        .route("/api/company", get(company::company).put(company::rename))
        .route("/api/recovery-code", post(recovery::create_another))
}

/// Leaves out the query, which later can have personal data.
async fn log_request(request: Request, next: Next) -> Response {
    let method = request.method().clone();
    let path = request.uri().path().to_owned();
    let response = next.run(request).await;
    tracing::info!(%method, %path, status = response.status().as_u16(), "request");
    response
}
