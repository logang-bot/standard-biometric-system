use serde_json::{Value, json};
use server::users::Role;
use sqlx::PgPool;

use crate::support::api_side::{ApiPort, code, events_so_far};
use crate::support::people::{DEACTIVATE, PASSWORD, change_user, insert_user};

fn luis() -> Value {
    json!({ "name": " Luis Vargas ", "username": "Luis.Vargas", "role": "hr", "password": PASSWORD })
}

fn with(mut body: Value, field: &str, value: impl Into<Value>) -> Value {
    body[field] = value.into();
    body
}

/// The company, as the setup leaves it.
async fn save_company(pool: &PgPool) {
    let insert = "INSERT INTO installation (company_name, recovery_code_hash) VALUES ('Illimani', 'hash')";
    sqlx::query(insert).execute(pool).await.unwrap();
}

fn kinds(api: &mut ApiPort) -> Vec<&'static str> {
    events_so_far(&mut api.events).into_iter().map(|event| event.kind).collect()
}

#[sqlx::test]
async fn a_user_is_created_listed_and_changed(pool: PgPool) {
    let mut api = ApiPort::open(&pool).await;
    let (status, created) = api.ask("POST /api/users", luis()).await;
    let expected = json!({
        "id": created["id"], "username": "luis.vargas", "name": "Luis Vargas",
        "role": "hr", "active": true, "passwordIsTemporary": true,
    });
    assert_eq!((status, &created), (200, &expected));
    assert_eq!(api.get("/api/users").await.1[1], created);
    assert_eq!(kinds(&mut api), ["users.changed", "session.to_check"]);

    let address = format!("PATCH /api/users/{}", created["id"]);
    let changed = api.ask(&address, json!({ "role": "read_only" })).await;
    assert_eq!(changed, (200, with(created, "role", "read_only")));
    assert_eq!(kinds(&mut api), ["users.changed", "session.to_check"]);
    assert_eq!(api.ask(&address, json!({ "role": "read_only" })).await, changed);
    assert!(kinds(&mut api).is_empty(), "nothing had changed");
}

#[sqlx::test]
async fn each_reason_not_to_create_a_user_has_its_code(pool: PgPool) {
    let mut api = ApiPort::open(&pool).await;
    insert_user(&pool, "ana.rojas", Role::Hr).await;
    change_user(&pool, "ana.rojas", DEACTIVATE).await;
    let cases = [
        (with(luis(), "name", "  "), (400, "invalid_name")),
        (with(luis(), "username", "ab"), (400, "invalid_username")),
        (with(luis(), "username", "Ana.Rojas"), (409, "username_taken")),
        (with(luis(), "password", "1234567"), (400, "invalid_password")),
        (with(luis(), "role", "owner"), (400, "bad_request")),
        (json!({ "name": "Luis" }), (400, "bad_request")),
    ];
    for (body, expected) in cases {
        assert_eq!(code(&api.ask("POST /api/users", body.clone()).await), expected, "{body}");
    }
    assert!(kinds(&mut api).is_empty());
}

#[sqlx::test]
async fn each_reason_not_to_change_a_user_has_its_code(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    let admin = insert_user(&pool, "admin", Role::Admin).await;
    let own = format!("PATCH /api/users/{admin}");
    insert_user(&pool, "luis", Role::Hr).await;
    let cases = [
        (own.as_str(), json!({ "role": "hr" }), (409, "last_admin")),
        (&own, json!({ "active": false }), (409, "last_admin")),
        (&own, json!({ "username": "luis" }), (409, "username_taken")),
        (&own, json!({ "username": "ñato" }), (400, "invalid_username")),
        (&own, json!({ "name": "" }), (400, "invalid_name")),
        (&own, json!({ "password": PASSWORD }), (400, "bad_request")),
        ("PATCH /api/users/999", json!({ "active": false }), (404, "not_found")),
        ("PATCH /api/users/first", json!({ "active": false }), (404, "not_found")),
    ];
    for (request, body, expected) in cases {
        assert_eq!(code(&api.ask(request, body.clone()).await), expected, "{request} {body}");
    }
}

#[sqlx::test]
async fn a_temporary_password_is_for_someone_else(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    let admin = insert_user(&pool, "admin", Role::Admin).await;
    let luis = insert_user(&pool, "luis", Role::Hr).await;
    let give = |id: i64| format!("PUT /api/users/{id}/password");
    let given = api.ask(&give(luis), json!({ "password": PASSWORD })).await;
    assert_eq!((given.0, &given.1["passwordIsTemporary"]), (200, &json!(true)));
    assert_eq!(code(&api.ask(&give(admin), json!({ "password": PASSWORD })).await), (400, "bad_request"));
    assert_eq!(code(&api.ask(&give(luis), json!({ "password": "corta" })).await), (400, "invalid_password"));
    assert_eq!(code(&api.ask(&give(999), json!({ "password": PASSWORD })).await), (404, "not_found"));
}

#[sqlx::test]
async fn the_history_is_given_from_a_record_backwards(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    assert_eq!(api.get("/api/activity").await, (200, json!({ "entries": [], "hasEarlier": false })));
    let luis = api.ask("POST /api/users", luis()).await.1;
    api.ask(&format!("PATCH /api/users/{}", luis["id"]), json!({ "active": false })).await;

    let (status, page) = api.get("/api/activity").await;
    let newest = &page["entries"][0];
    let expected = json!({
        "id": newest["id"], "happenedAt": newest["happenedAt"], "userName": "admin", "username": "admin",
        "action": "user_deactivated", "subject": "Luis Vargas",
        "before": { "active": true }, "after": { "active": false },
    });
    assert_eq!((status, newest), (200, &expected));
    let earlier = api.get(&format!("/api/activity?before={}", newest["id"])).await.1;
    assert_eq!((earlier["entries"].as_array().unwrap().len(), &earlier["hasEarlier"]), (1, &json!(false)));
    assert_eq!(code(&api.get("/api/activity?before=last").await), (400, "bad_request"));
}

#[sqlx::test]
async fn the_company_can_be_renamed(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    save_company(&pool).await;
    let renamed = json!({ "name": "Comercial Illimani" });
    assert_eq!(api.ask("PUT /api/company", json!({ "name": " Comercial Illimani " })).await, (200, renamed.clone()));
    assert_eq!(code(&api.ask("PUT /api/company", json!({ "name": " " })).await), (400, "invalid_name"));
    assert_eq!(api.get("/api/company").await, (200, renamed));
}

#[sqlx::test]
async fn another_recovery_code_needs_the_password(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    save_company(&pool).await;
    let ask = async |password: &str| api.ask("POST /api/recovery-code", json!({ "currentPassword": password })).await;
    assert_eq!(code(&ask("incorrecta").await), (403, "wrong_password"));
    let (status, answer) = ask(PASSWORD).await;
    assert_eq!((status, answer["recoveryCode"].as_str().unwrap().len()), (200, 14));
}
