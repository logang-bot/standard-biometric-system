use axum::body::Body;
use serde_json::json;
use server::terminals::{TerminalName, TerminalStatus, approve, list, record_contact};
use sqlx::PgPool;

use crate::support::api_side::{ApiPort, code, events_so_far, next_event, post};
use crate::support::people::actor_in;
use crate::support::data::approved_terminal;
use crate::support::{api_state, unreachable_database};

async fn pending(pool: &PgPool, serial_number: &str) -> i64 {
    record_contact(pool, serial_number).await.unwrap().unwrap().id
}

#[sqlx::test]
async fn every_terminal_is_listed_with_the_pending_ones_first(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    assert_eq!(api.get("/api/terminals").await, (200, json!([])));
    let approved = approved_terminal(&pool, "SIM0001").await;
    let new = pending(&pool, "SIM0002").await;

    let (status, terminals) = api.get("/api/terminals").await;
    assert_eq!((status, &terminals[0]["id"], &terminals[1]["id"]), (200, &json!(new), &json!(approved.id)));
    let expected = json!({
        "id": approved.id,
        "serialNumber": "SIM0001",
        "name": "Terminal SIM0001",
        "status": "approved",
        "connected": true,
        "firstContactAt": approved.first_contact_at,
        "lastContactAt": approved.last_contact_at,
    });
    assert_eq!(terminals[1], expected);
}

#[sqlx::test]
async fn approving_and_blocking_answer_with_the_terminal_and_tell_every_client(pool: PgPool) {
    let mut api = ApiPort::open(&pool).await;
    let id = pending(&pool, "SIM0001").await;

    let (status, approved) = api.post(&format!("/api/terminals/{id}/approve"), r#"{ "name": " Entrada " }"#).await;
    assert_eq!((status, &approved["status"], &approved["name"]), (200, &json!("approved"), &json!("Entrada")));
    let event = next_event(&mut api.events).await;
    assert_eq!((event.kind, event.data), ("terminal.changed", approved));

    let (status, blocked) = api.post(&format!("/api/terminals/{id}/block"), "").await;
    assert_eq!((status, &blocked["status"], &blocked["name"]), (200, &json!("blocked"), &json!("Entrada")));
    let event = next_event(&mut api.events).await;
    assert_eq!((event.kind, event.data), ("terminal.changed", blocked));
}

#[sqlx::test]
async fn each_reason_not_to_approve_has_its_code(pool: PgPool) {
    let mut api = ApiPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let id = pending(&pool, "SIM0002").await;
    let approve_it = format!("/api/terminals/{id}/approve");
    let too_long = json!({ "name": "a".repeat(61) }).to_string();

    let cases = [
        (r#"{ "name": "  " }"#, (400, "invalid_name")),
        (too_long.as_str(), (400, "invalid_name")),
        (r#"{ "name": "terminal sim0001" }"#, (409, "name_taken")),
        (r#"{ "nombre": "Entrada" }"#, (400, "bad_request")),
        ("not json", (400, "bad_request")),
    ];
    for (body, expected) in cases {
        assert_eq!(code(&api.post(&approve_it, body).await), expected, "{body}");
    }
    assert_eq!(list(&pool).await.unwrap()[0].status, TerminalStatus::Pending);
    assert!(events_so_far(&mut api.events).is_empty());
}

#[sqlx::test]
async fn a_terminal_that_had_already_changed_or_does_not_exist_has_its_code(pool: PgPool) {
    let mut api = ApiPort::open(&pool).await;
    let id = pending(&pool, "SIM0001").await;
    approve(&actor_in(&pool).await, id, &TerminalName::parse("Entrada").unwrap()).await.unwrap();
    let late = api.post(&format!("/api/terminals/{id}/approve"), r#"{ "name": "Otra" }"#).await;
    assert_eq!(code(&late), (409, "terminal_status_changed"));
    assert_eq!(code(&api.post("/api/terminals/999/block", "").await), (404, "not_found"));
    assert_eq!(code(&api.post("/api/terminals/first/block", "").await), (404, "not_found"));
    assert!(events_so_far(&mut api.events).is_empty());
}

#[sqlx::test]
async fn another_web_page_cannot_approve(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    let id = pending(&pool, "SIM0001").await;
    let path = format!("/api/terminals/{id}/approve");
    let name = r#"{ "name": "Entrada" }"#;
    let from_elsewhere = post(&path).header("origin", "http://example.com").body(Body::from(name)).unwrap();
    assert_eq!(code(&api.send(from_elsewhere).await), (403, "forbidden_origin"));
    assert_eq!(list(&pool).await.unwrap()[0].status, TerminalStatus::Pending);

    let from_the_window = post(&path).header("origin", "tauri://localhost").body(Body::from(name)).unwrap();
    assert_eq!(api.send(from_the_window).await.0, 200);
}

#[tokio::test]
async fn without_a_database_terminals_are_unavailable() {
    let api = ApiPort::with(api_state(unreachable_database()));
    assert_eq!(code(&api.get("/api/terminals").await), (503, "database_unavailable"));
    assert_eq!(code(&api.post("/api/terminals/1/block", "").await), (503, "database_unavailable"));
}
