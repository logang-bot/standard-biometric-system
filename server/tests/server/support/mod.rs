pub mod api_side;
pub mod channel;
pub mod data;
pub mod log;
pub mod people;
pub mod relay;
pub mod terminal_side;

use std::sync::Arc;
use std::time::Duration;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::Response;
use axum::Router;
use http_body_util::BodyExt;
use serde_json::Value;
use server::access::Checks;
use server::api::{ApiState, allowed_origins};
use server::database::{Database, DatabaseConfig, DatabaseState, MIGRATIONS, Timing};
use server::events::EventBus;
use server::settings::DatabaseUrl;
use sqlx::migrate::Migrator;
use sqlx::postgres::PgConnectOptions;
use tower::ServiceExt;

pub const FAST: Timing = Timing {
    first_wait: Duration::from_millis(20),
    longest_wait: Duration::from_millis(100),
    check_every: Duration::from_millis(50),
    answer_within: Duration::from_secs(3),
};

const LONGEST_TEST_WAIT: Duration = Duration::from_secs(10);

pub fn config(options: PgConnectOptions, migrations: &'static Migrator) -> DatabaseConfig {
    DatabaseConfig { url: DatabaseUrl::from(options), migrations, timing: FAST }
}

pub fn connect(options: PgConnectOptions, migrations: &'static Migrator) -> Database {
    Database::connect(config(options, migrations), EventBus::new(16))
}

/// The schema version of a database that this server brought up to date.
pub fn newest_version() -> i64 {
    MIGRATIONS.iter().map(|migration| migration.version).max().unwrap()
}

/// A database at a port where nobody listens.
pub fn unreachable_database() -> Database {
    connect(PgConnectOptions::new_without_pgpass().host("127.0.0.1").port(1), &MIGRATIONS)
}

pub async fn reaches(database: &Database, state: DatabaseState) {
    let reached = async {
        while database.status().state != state {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
    };
    let result = tokio::time::timeout(LONGEST_TEST_WAIT, reached).await;
    assert!(result.is_ok(), "expected {state:?}, but it is {:?}", database.status());
}

pub fn api_state(database: Database) -> ApiState {
    ApiState {
        database,
        events: EventBus::new(16),
        checks: Arc::new(Checks::default()),
        ping_every: Duration::from_secs(20),
        allowed_origins: allowed_origins(true),
    }
}

/// A request like the ones of a program of this PC.
pub fn get(path: &str) -> Request<Body> {
    Request::get(path).header("host", "127.0.0.1:8080").body(Body::empty()).unwrap()
}

pub async fn ask(api: &Router, request: Request<Body>) -> Response {
    api.clone().oneshot(request).await.unwrap()
}

pub async fn json_of(response: Response) -> (StatusCode, Value) {
    let status = response.status();
    let body = response.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&body).unwrap())
}
