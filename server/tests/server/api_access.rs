use serde_json::{Value, json};
use server::access::SessionKey;
use server::users::Role;
use sqlx::PgPool;

use crate::support::api_side::{ApiPort, code, next_event};
use crate::support::people::{MAKE_TEMPORARY, PASSWORD, change_user, session_of};

const NEW: &str = "otra clave de prueba";

fn setup() -> Value {
    json!({ "companyName": " Illimani ", "name": "Ana Rojas", "username": "Ana.Rojas", "password": PASSWORD })
}

fn with(mut body: Value, field: &str, value: impl Into<Value>) -> Value {
    body[field] = value.into();
    body
}

/// A new installation, where nobody has a session.
async fn new_installation(pool: &PgPool) -> ApiPort {
    let api = ApiPort::open(pool).await.without_session();
    sqlx::query("TRUNCATE sessions, users CASCADE").execute(pool).await.unwrap_err();
    sqlx::query("UPDATE users SET active = false").execute(pool).await.unwrap();
    api
}

fn key_in(answer: &Value) -> SessionKey {
    SessionKey::from(answer["key"].as_str().unwrap())
}

#[sqlx::test]
async fn the_setup_gives_a_session_and_the_code_once(pool: PgPool) {
    let api = new_installation(&pool).await;
    assert_eq!(api.get("/api/setup").await, (200, json!({ "needed": true })));
    let (status, done) = api.ask("POST /api/setup", setup()).await;
    let user = json!({
        "id": done["user"]["id"], "username": "ana.rojas", "name": "Ana Rojas",
        "role": "admin", "active": true, "passwordIsTemporary": false,
    });
    assert_eq!((status, &done["user"], done["recoveryCode"].as_str().unwrap().len()), (200, &user, 14));
    assert_eq!(api.get("/api/setup").await, (200, json!({ "needed": false })));
    assert_eq!(code(&api.ask("POST /api/setup", setup()).await), (409, "setup_done"));
    let api = api.with_key(key_in(&done));
    assert_eq!(api.get("/api/company").await, (200, json!({ "name": "Illimani" })));
}

#[sqlx::test]
async fn each_field_of_the_setup_has_its_code(pool: PgPool) {
    let api = new_installation(&pool).await;
    let cases = [
        (with(setup(), "companyName", "  "), (400, "invalid_name")),
        (with(setup(), "companyName", "a".repeat(101)), (400, "invalid_name")),
        (with(setup(), "name", ""), (400, "invalid_name")),
        (with(setup(), "username", "ana rojas"), (400, "invalid_username")),
        (with(setup(), "username", "admin"), (409, "username_taken")),
        (with(setup(), "password", "12345"), (400, "invalid_password")),
        (with(setup(), "password", 12345678), (400, "bad_request")),
        (json!({}), (400, "bad_request")),
    ];
    for (body, expected) in cases {
        assert_eq!(code(&api.ask("POST /api/setup", body.clone()).await), expected, "{body}");
    }
    assert_eq!(api.get("/api/setup").await, (200, json!({ "needed": true })));
}

#[sqlx::test]
async fn logging_in_and_out(pool: PgPool) {
    let api = ApiPort::open(&pool).await.without_session();
    let right = json!({ "username": " ADMIN ", "password": PASSWORD });
    let (status, opened) = api.ask("POST /api/session", right).await;
    assert_eq!((status, &opened["user"]["username"], opened.as_object().unwrap().len()), (200, &json!("admin"), 2));

    let api = api.with_key(key_in(&opened));
    assert_eq!(api.get("/api/punches").await.0, 200);
    assert_eq!(api.ask("DELETE /api/session", Value::Null).await, (204, Value::Null));
    assert_eq!(code(&api.get("/api/punches").await), (401, "session_required"));
}

#[sqlx::test]
async fn a_refused_login_has_the_same_answer_until_it_has_to_wait(pool: PgPool) {
    let api = ApiPort::open(&pool).await.without_session();
    let wrong = |username: &str| json!({ "username": username, "password": "incorrecta" });
    let known = api.ask("POST /api/session", wrong("admin")).await;
    assert_eq!(code(&known), (401, "wrong_credentials"));
    assert_eq!(api.ask("POST /api/session", wrong("nobody")).await, known);
    for _ in 0..3 {
        api.ask("POST /api/session", wrong("admin")).await;
    }
    assert_eq!(code(&api.ask("POST /api/session", wrong("admin")).await), (429, "too_many_attempts"));
}

#[sqlx::test]
async fn a_body_that_is_not_valid_is_not_quoted(pool: PgPool) {
    let api = ApiPort::open(&pool).await.without_session();
    for body in [json!({ "username": "ana", "password": 86428642 }), json!({ "username": 86428642, "password": "" })] {
        let answer = api.ask("POST /api/session", body).await;
        assert_eq!(code(&answer), (400, "bad_request"));
        assert!(!answer.1.to_string().contains("8642"), "{answer:?}");
    }
}

#[sqlx::test]
async fn changing_ones_own_password(pool: PgPool) {
    let mut api = ApiPort::open(&pool).await.with_key(session_of(&pool, "ana", Role::Hr).await);
    let change = |current: Value, new: &str| json!({ "currentPassword": current, "newPassword": new });
    let cases = [
        (change("incorrecta".into(), NEW), (403, "wrong_password")),
        (change(PASSWORD.into(), PASSWORD), (400, "same_password")),
        (change(PASSWORD.into(), "corta"), (400, "invalid_password")),
        (change(Value::Null, NEW), (400, "bad_request")),
    ];
    for (body, expected) in cases {
        assert_eq!(code(&api.ask("PUT /api/session/password", body.clone()).await), expected, "{body}");
    }
    let (status, user) = api.ask("PUT /api/session/password", change(PASSWORD.into(), NEW)).await;
    assert_eq!((status, &user["username"]), (200, &json!("ana")));
    assert_eq!(next_event(&mut api.events).await.kind, "users.changed");
}

#[sqlx::test]
async fn a_temporary_password_is_replaced_without_writing_it_again(pool: PgPool) {
    let api = ApiPort::open(&pool).await.with_key(session_of(&pool, "ana", Role::Hr).await);
    change_user(&pool, "ana", MAKE_TEMPORARY).await;
    let same = api.ask("PUT /api/session/password", json!({ "newPassword": PASSWORD })).await;
    assert_eq!(code(&same), (400, "same_password"));
    let (status, user) = api.ask("PUT /api/session/password", json!({ "newPassword": NEW })).await;
    assert_eq!((status, &user["passwordIsTemporary"]), (200, &json!(false)));
    assert_eq!(api.get("/api/punches").await.0, 200);
}

#[sqlx::test]
async fn recovering_a_password_with_the_code(pool: PgPool) {
    let api = new_installation(&pool).await;
    let done = api.ask("POST /api/setup", setup()).await.1;
    session_of(&pool, "luis", Role::Hr).await;
    let right = json!({ "code": done["recoveryCode"], "username": "ana.rojas", "newPassword": NEW });
    let cases = [
        (with(right.clone(), "code", "K7QF-9XHM-2RTW"), (403, "wrong_recovery_code")),
        (with(right.clone(), "username", "luis"), (409, "not_an_admin")),
        (with(right.clone(), "newPassword", "corta"), (400, "invalid_password")),
        (with(right.clone(), "code", 86428642), (400, "bad_request")),
    ];
    for (body, expected) in cases {
        assert_eq!(code(&api.ask("POST /api/recovery", body.clone()).await), expected, "{body}");
    }
    let (status, recovered) = api.ask("POST /api/recovery", right.clone()).await;
    assert_eq!((status, &recovered["user"]["username"]), (200, &json!("ana.rojas")));
    assert_ne!(recovered["recoveryCode"], done["recoveryCode"]);
    assert_eq!(code(&api.ask("POST /api/recovery", right).await), (403, "wrong_recovery_code"));
}
