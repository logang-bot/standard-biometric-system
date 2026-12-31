use std::time::Duration;

use axum::Router;
use axum::body::Body;
use axum::http::Request;
use http_body_util::BodyExt;
use serde_json::Value;
use server::access::SessionKey;
use server::api::{ApiState, router};
use server::database::{DatabaseState, MIGRATIONS};
use server::events::{Event, Subscription};
use server::users::Role;
use sqlx::PgPool;

use super::people::session_of;
use super::{api_state, ask, connect, get, reaches};

/// The API with its own database, and the events it publishes. Its requests
/// have the session of an admin, unless the test says another thing.
pub struct ApiPort {
    pub router: Router,
    pub events: Subscription,
    key: Option<SessionKey>,
}

impl ApiPort {
    pub async fn open(pool: &PgPool) -> Self {
        let database = connect((*pool.connect_options()).clone(), &MIGRATIONS);
        reaches(&database, DatabaseState::Connected).await;
        Self::with(api_state(database)).with_key(session_of(pool, "admin", Role::Admin).await)
    }

    pub fn with(state: ApiState) -> Self {
        Self { events: state.events.subscribe().1, router: router(state), key: None }
    }

    pub fn with_key(self, key: SessionKey) -> Self {
        Self { key: Some(key), ..self }
    }

    pub fn without_session(self) -> Self {
        Self { key: None, ..self }
    }

    pub async fn get(&self, path: &str) -> (u16, Value) {
        self.send(get(path)).await
    }

    pub async fn post(&self, path: &str, body: &str) -> (u16, Value) {
        self.send(post(path).body(Body::from(body.to_owned())).unwrap()).await
    }

    /// A change with one of the other methods.
    pub async fn ask(&self, request: &str, body: Value) -> (u16, Value) {
        let (method, path) = request.split_once(' ').unwrap();
        self.send(post(path).method(method).body(Body::from(body.to_string())).unwrap()).await
    }

    /// The body is null when the answer has none.
    pub async fn send(&self, mut request: Request<Body>) -> (u16, Value) {
        if let Some(key) = &self.key {
            let header = format!("Bearer {}", key.as_str()).parse().unwrap();
            request.headers_mut().insert("authorization", header);
        }
        let response = ask(&self.router, request).await;
        let status = response.status().as_u16();
        let body = response.into_body().collect().await.unwrap().to_bytes();
        (status, if body.is_empty() { Value::Null } else { serde_json::from_slice(&body).unwrap() })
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
