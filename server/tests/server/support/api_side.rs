use std::time::Duration;

use axum::Router;
use axum::body::Body;
use axum::http::Request;
use serde_json::Value;
use server::api::{ApiState, router};
use server::database::{DatabaseState, MIGRATIONS};
use server::events::{Event, Subscription};
use sqlx::PgPool;

use super::{api_state, ask, connect, get, json_of, reaches};

/// The API with its own database, and the events it publishes.
pub struct ApiPort {
    pub router: Router,
    pub events: Subscription,
}

impl ApiPort {
    pub async fn open(pool: &PgPool) -> Self {
        let database = connect((*pool.connect_options()).clone(), &MIGRATIONS);
        reaches(&database, DatabaseState::Connected).await;
        Self::with(api_state(database))
    }

    pub fn with(state: ApiState) -> Self {
        Self { events: state.events.subscribe().1, router: router(state) }
    }

    pub async fn get(&self, path: &str) -> (u16, Value) {
        self.send(get(path)).await
    }

    pub async fn post(&self, path: &str, body: &str) -> (u16, Value) {
        self.send(post(path).body(Body::from(body.to_owned())).unwrap()).await
    }

    pub async fn send(&self, request: Request<Body>) -> (u16, Value) {
        let (status, body) = json_of(ask(&self.router, request).await).await;
        (status.as_u16(), body)
    }
}

/// A request that changes something, still without its body.
pub fn post(path: &str) -> axum::http::request::Builder {
    Request::post(path).header("host", "127.0.0.1:8080").header("content-type", "application/json")
}

pub fn code(answer: &(u16, Value)) -> (u16, &str) {
    (answer.0, answer.1["error"]["code"].as_str().unwrap_or("no code"))
}

pub async fn next_event(events: &mut Subscription) -> Event {
    let waiting = tokio::time::timeout(Duration::from_secs(5), events.recv());
    (*waiting.await.expect("no event arrived").unwrap()).clone()
}

/// Every event that is already waiting.
pub fn events_so_far(events: &mut Subscription) -> Vec<Event> {
    std::iter::from_fn(|| events.try_recv().ok()).map(|event| (*event).clone()).collect()
}
