use std::time::Duration;

use axum::body::Body;
use axum::http::{Method, Request};
use http_body_util::BodyExt;
use server::database::{Database, DatabaseState, MIGRATIONS};
use server::events::EventBus;
use server::receiver::{Limits, Receiver, ReceiverState};
use sqlx::PgPool;

use super::{ask, connect, reaches};

pub const SHORT_LIMITS: Limits =
    Limits { upload_bytes: 5 * 1024 * 1024, message_time: Duration::from_millis(1500) };

/// The terminals' port, and what a test needs to look behind it.
pub struct TerminalsPort {
    pub receiver: Receiver,
    pub events: EventBus,
    pub database: Database,
}

impl TerminalsPort {
    pub async fn open(pool: &PgPool) -> Self {
        Self::open_with(pool, Limits::default()).await
    }

    pub async fn open_with(pool: &PgPool, limits: Limits) -> Self {
        let database = connect((*pool.connect_options()).clone(), &MIGRATIONS);
        reaches(&database, DatabaseState::Connected).await;
        Self::new(database, limits)
    }

    pub fn new(database: Database, limits: Limits) -> Self {
        let events = EventBus::new(256);
        let state = ReceiverState { database: database.clone(), events: events.clone(), limits };
        Self { receiver: Receiver::new(state), events, database }
    }

    pub async fn get(&self, path: &str) -> (u16, String) {
        self.send(Method::GET, path, "").await
    }

    pub async fn post(&self, path: &str, body: impl Into<Body>) -> (u16, String) {
        self.send(Method::POST, path, body).await
    }

    async fn send(&self, method: Method, path: &str, body: impl Into<Body>) -> (u16, String) {
        let request = Request::builder().method(method).uri(path).body(body.into()).unwrap();
        let response = ask(self.receiver.router(), request).await;
        let status = response.status().as_u16();
        let body = response.into_body().collect().await.unwrap().to_bytes();
        (status, String::from_utf8(body.to_vec()).unwrap())
    }
}
