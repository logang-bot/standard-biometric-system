//! Every endpoint with every kind of caller, so that one added to the wrong
//! group, or forgotten here, is noticed.

use serde_json::{Value, json};
use server::access::SessionKey;
use server::users::Role;
use sqlx::PgPool;

use crate::support::api_side::{ApiPort, code};
use crate::support::people::{MAKE_TEMPORARY, PASSWORD, change_user, session_of};
use crate::support::{api_state, unreachable_database};

const WITH_ANY_PASSWORD: [&str; 2] = ["PUT /api/session/password", "DELETE /api/session"];
const FOR_ANY_USER: [&str; 2] = ["GET /api/punches", "GET /api/terminals"];
const FOR_ADMINS: [&str; 10] = [
    "POST /api/terminals/999/approve",
    "POST /api/terminals/999/block",
    "GET /api/users",
    "POST /api/users",
    "PATCH /api/users/999",
    "PUT /api/users/999/password",
    "GET /api/activity",
    "GET /api/company",
    "PUT /api/company",
    "POST /api/recovery-code",
];

/// The reasons why an endpoint isn't even reached.
const REFUSALS: [&str; 3] = ["session_required", "password_change_required", "forbidden_role"];

fn protected() -> impl Iterator<Item = &'static str> {
    FOR_ANY_USER.into_iter().chain(FOR_ADMINS).chain(WITH_ANY_PASSWORD)
}

/// Why it wasn't let in, or nothing if it was.
async fn refusal(api: &ApiPort, request: &str) -> Option<String> {
    let answer = api.ask(request, json!({ "name": "" })).await;
    let refusal = code(&answer).1.to_owned();
    REFUSALS.contains(&refusal.as_str()).then_some(refusal)
}

async fn assert_all(api: &ApiPort, requests: impl IntoIterator<Item = &'static str>, expected: Option<&str>) {
    for request in requests {
        assert_eq!(refusal(api, request).await.as_deref(), expected, "{request}");
    }
}

#[sqlx::test]
async fn without_a_session_nothing_else_is_given(pool: PgPool) {
    let api = ApiPort::open(&pool).await.without_session();
    assert_all(&api, protected(), Some("session_required")).await;
    let api = api.with_key(SessionKey::from("invented"));
    assert_all(&api, protected(), Some("session_required")).await;
    assert_eq!(api.get("/api/punches").await.1.as_object().unwrap().len(), 1, "it has only the error");
}

#[sqlx::test]
async fn a_temporary_password_only_allows_to_choose_another_or_leave(pool: PgPool) {
    let key = session_of(&pool, "ana", Role::Admin).await;
    change_user(&pool, "ana", MAKE_TEMPORARY).await;
    let api = ApiPort::open(&pool).await.with_key(key);
    assert_all(&api, FOR_ANY_USER.into_iter().chain(FOR_ADMINS), Some("password_change_required")).await;
    assert_all(&api, WITH_ANY_PASSWORD, None).await;
}

#[sqlx::test]
async fn hr_and_read_only_see_the_data_and_nothing_of_an_admin(pool: PgPool) {
    for (username, role) in [("luis", Role::Hr), ("marta", Role::ReadOnly)] {
        let api = ApiPort::open(&pool).await.with_key(session_of(&pool, username, role).await);
        assert_all(&api, FOR_ADMINS, Some("forbidden_role")).await;
        assert_all(&api, FOR_ANY_USER.into_iter().chain(WITH_ANY_PASSWORD), None).await;
    }
}

#[sqlx::test]
async fn an_admin_can_do_everything(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    assert_all(&api, protected(), None).await;
    assert_all(&api, FOR_ANY_USER, Some("session_required")).await;
}

#[sqlx::test]
async fn a_new_role_applies_to_an_open_session(pool: PgPool) {
    let api = ApiPort::open(&pool).await.with_key(session_of(&pool, "ana", Role::Admin).await);
    assert_eq!(api.get("/api/users").await.0, 200);
    change_user(&pool, "ana", "UPDATE users SET role = 'hr' WHERE username = $1").await;
    assert_eq!(code(&api.get("/api/users").await), (403, "forbidden_role"));
    assert_eq!(api.get("/api/punches").await.0, 200);
}

#[tokio::test]
async fn without_a_database_nobody_is_told_to_log_in() {
    let api = ApiPort::with(api_state(unreachable_database())).with_key(SessionKey::from("one that was given"));
    for request in protected().chain(["GET /api/setup", "POST /api/session", "POST /api/setup", "POST /api/recovery"]) {
        let answer = api.ask(request, body_for_anyone()).await;
        assert_eq!(code(&answer), (503, "database_unavailable"), "{request}");
    }
}

/// It has what any of the open endpoints asks for.
fn body_for_anyone() -> Value {
    json!({
        "companyName": "Illimani", "name": "Ana", "username": "ana",
        "password": PASSWORD, "newPassword": PASSWORD, "code": "K7QF-9XHM-2RTW",
    })
}
