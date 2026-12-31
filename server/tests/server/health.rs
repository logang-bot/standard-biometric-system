use axum::Router;
use axum::extract::State;
use axum::http::{Request, StatusCode};
use axum::routing::get as on_get;
use serde_json::json;
use server::activity::Action;
use server::api::{ApiError, ApiState, CODES, router, router_with};
use server::database::{Database, DatabaseState, MIGRATIONS};
use server::punches::{Kind, Method};
use server::terminals::TerminalStatus;
use server::users::Role;
use sqlx::migrate::Migrator;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::support::log::CapturedLog;
use crate::support::{api_state, ask, connect, get, json_of, newest_version, reaches, unreachable_database};

async fn health_of(database: Database, state: DatabaseState) -> serde_json::Value {
    reaches(&database, state).await;
    let (status, body) = json_of(ask(&router(api_state(database)), get("/api/health")).await).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["version"], server::VERSION);
    body["database"].clone()
}

async fn code_of(api: &Router, request: Request<axum::body::Body>) -> (u16, String) {
    let (status, body) = json_of(ask(api, request).await).await;
    assert!(body["error"]["message"].is_string(), "{body}");
    (status.as_u16(), body["error"]["code"].as_str().unwrap().to_owned())
}

#[sqlx::test(migrations = false)]
async fn it_gives_the_version_of_a_connected_database(_: PgPoolOptions, options: PgConnectOptions) {
    let health = health_of(connect(options, &MIGRATIONS), DatabaseState::Connected).await;
    assert_eq!(health, json!({ "state": "connected", "schemaVersion": newest_version() }));
}

#[sqlx::test(migrations = false)]
async fn it_says_when_the_database_is_too_new(_: PgPoolOptions, options: PgConnectOptions) {
    reaches(&connect(options.clone(), &MIGRATIONS), DatabaseState::Connected).await;
    static OLD: Migrator = Migrator::DEFAULT;
    let health = health_of(connect(options, &OLD), DatabaseState::TooNew).await;
    assert_eq!(health, json!({ "state": "too_new" }));
}

#[tokio::test]
async fn it_answers_without_a_database() {
    let connecting = json!(unreachable_database().status());
    assert_eq!(connecting, json!({ "state": "connecting" }));
    let health = health_of(unreachable_database(), DatabaseState::Unavailable).await;
    assert_eq!(health, json!({ "state": "unavailable" }));
}

#[test]
fn a_failed_migration_has_its_own_state() {
    assert_eq!(json!(DatabaseState::MigrationFailed), json!("migration_failed"));
}

#[tokio::test]
async fn unknown_addresses_and_methods_are_not_found() {
    let api = router(api_state(unreachable_database()));
    let post = Request::post("/api/health").header("host", "localhost").body(axum::body::Body::empty()).unwrap();
    assert_eq!(code_of(&api, get("/api/nothing")).await, (404, "not_found".into()));
    assert_eq!(code_of(&api, get("/")).await, (404, "not_found".into()));
    assert_eq!(code_of(&api, post).await, (404, "not_found".into()));
    assert_eq!(code_of(&api, get("/api/events")).await, (400, "bad_request".into()));
}

#[tokio::test]
async fn an_endpoint_that_needs_the_database_says_it_is_unavailable() {
    let needs_it = on_get(|State(state): State<ApiState>| async move { state.pool().map(|_| "data") });
    let api = router_with(Router::new().route("/api/data", needs_it), api_state(unreachable_database()));
    assert_eq!(code_of(&api, get("/api/data")).await, (503, "database_unavailable".into()));
}

#[tokio::test]
async fn the_details_of_an_unexpected_failure_only_go_to_the_log() {
    let log = CapturedLog::start();
    let fails = on_get(|| async { Err::<(), _>(ApiError::Internal("SELECT * FROM /etc/people".into())) });
    let api = router_with(Router::new().route("/api/fails", fails), api_state(unreachable_database()));

    let (status, body) = json_of(ask(&api, get("/api/fails?name=Ana")).await).await;
    assert_eq!((status.as_u16(), body["error"]["code"].as_str()), (500, Some("internal")));
    assert!(!body.to_string().contains("SELECT") && !body.to_string().contains("/etc"), "{body}");
    assert!(log.text().contains("SELECT * FROM /etc/people"), "{}", log.text());
    assert!(log.text().contains("/api/fails") && !log.text().contains("Ana"), "{}", log.text());
}

#[test]
fn the_application_knows_every_code() {
    let shared: serde_json::Value = serde_json::from_str(include_str!("../../../shared/server-codes.json")).unwrap();
    assert_eq!(shared["errors"], json!(CODES.iter().map(|code| code.name).collect::<Vec<_>>()));
    assert_eq!(shared["roles"], json!(Role::ALL));
    assert_eq!(shared["actions"], json!(Action::ALL));
    let states = [
        DatabaseState::Connecting,
        DatabaseState::Connected,
        DatabaseState::Unavailable,
        DatabaseState::TooNew,
        DatabaseState::MigrationFailed,
    ];
    assert_eq!(shared["databaseStates"], json!(states));
    assert_eq!(shared["punchKinds"], json!(Kind::ALL));
    assert_eq!(shared["punchMethods"], json!(Method::ALL));
    let statuses = [TerminalStatus::Pending, TerminalStatus::Approved, TerminalStatus::Blocked];
    assert_eq!(shared["terminalStatuses"], json!(statuses));
}
