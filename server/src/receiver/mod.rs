//! The port that ZKTeco terminals send their punches to. Only this module knows
//! their protocol, called ADMS or push. It comes from two open-source servers,
//! and is not verified with a real terminal yet.

pub mod attendance;
mod caller;
mod listener;
mod options;
mod refusal;
mod upload;

use std::time::Duration;

use axum::Router;
use axum::http::StatusCode;
use axum::middleware;
use axum::routing::{MethodRouter, get};
use sqlx::PgPool;
use tokio::net::TcpListener;
use tower_http::timeout::TimeoutLayer;

use crate::database::Database;
use crate::events::EventBus;
use refusal::Refusal;

#[derive(Debug, Clone, Copy)]
pub struct Limits {
    pub upload_bytes: usize,
    /// For the headers of a message, and again for the rest of it.
    pub message_time: Duration,
}

impl Default for Limits {
    fn default() -> Self {
        Self { upload_bytes: 5 * 1024 * 1024, message_time: Duration::from_secs(30) }
    }
}

#[derive(Clone)]
pub struct ReceiverState {
    pub database: Database,
    pub events: EventBus,
    pub limits: Limits,
}

impl ReceiverState {
    fn pool(&self) -> Result<&PgPool, Refusal> {
        self.database.pool().ok_or(Refusal::DatabaseUnavailable)
    }

    fn failed(&self, error: sqlx::Error) -> Refusal {
        self.database.check_now();
        Refusal::from(error)
    }
}

pub struct Receiver {
    router: Router,
    message_time: Duration,
}

impl Receiver {
    pub fn new(state: ReceiverState) -> Self {
        Self { message_time: state.limits.message_time, router: routes(state) }
    }

    pub fn router(&self) -> &Router {
        &self.router
    }

    /// Answers terminals until it is asked to stop, and then lets the messages
    /// in progress finish.
    pub async fn serve(self, listener: TcpListener, stop: impl Future<Output = ()>) {
        listener::serve(listener, self, stop).await;
    }
}

fn routes(state: ReceiverState) -> Router {
    let give_up = TimeoutLayer::with_status_code(StatusCode::REQUEST_TIMEOUT, state.limits.message_time);
    messages()
        .route_layer(middleware::from_fn_with_state(state.clone(), caller::identify))
        .fallback(refusal::not_found)
        .method_not_allowed_fallback(refusal::not_found)
        .layer(give_up)
        .with_state(state)
}

fn messages() -> Router<ReceiverState> {
    Router::new()
        .merge(with_and_without_aspx("/iclock/cdata", get(options::introduce).post(upload::receive)))
        .merge(with_and_without_aspx("/iclock/getrequest", get(upload::acknowledge)))
        .merge(with_and_without_aspx("/iclock/devicecmd", get(upload::acknowledge).post(upload::acknowledge)))
        .merge(with_and_without_aspx("/iclock/ping", get(upload::acknowledge)))
}

fn with_and_without_aspx(path: &str, answers: MethodRouter<ReceiverState>) -> Router<ReceiverState> {
    Router::new().route(path, answers.clone()).route(&format!("{path}.aspx"), answers)
}
