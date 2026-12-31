use chrono::{TimeDelta, Utc};
use serde_json::json;
use server::database::{DatabaseState, MIGRATIONS};
use server::users::Role;
use sqlx::PgPool;

use crate::support::api_side::{ApiPort, code};
use crate::support::data::{approved_terminal, punch, save};
use crate::support::people::session_of;
use crate::support::relay::Relay;
use crate::support::{api_state, connect, reaches, unreachable_database};

#[sqlx::test]
async fn a_day_is_given_with_its_punches(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    let terminal = approved_terminal(&pool, "SIM0001").await;
    save(&pool, &terminal, &[punch("0017", "2026-12-28T08:33:10"), punch("8", "2026-12-26T12:00:00")]).await;

    let (status, monday) = api.get("/api/punches?day=2026-12-28").await;
    assert_eq!(
        (status, &monday["day"], monday["punches"].as_array().unwrap().len()),
        (200, &json!("2026-12-28"), 1)
    );
    let expected = json!({
        "id": monday["punches"][0]["id"],
        "employeeNumber": "0017",
        "localTime": "2026-12-28T08:33:10",
        "kind": "entry",
        "method": "fingerprint",
        "terminalName": "Terminal SIM0001",
    });
    assert_eq!(monday["punches"][0], expected);
    assert_eq!(api.get("/api/punches?before=2026-12-28").await.1["day"], "2026-12-26");
    let none_left = api.get("/api/punches?before=2026-12-26").await;
    assert_eq!(none_left, (200, json!({ "day": null, "punches": [] })));
}

#[sqlx::test]
async fn without_a_day_it_is_today_in_bolivia(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    let today = (Utc::now() - TimeDelta::hours(4)).date_naive();
    assert_eq!(api.get("/api/punches").await, (200, json!({ "day": today, "punches": [] })));
}

#[sqlx::test]
async fn a_day_that_is_not_valid_is_a_bad_request(pool: PgPool) {
    let api = ApiPort::open(&pool).await;
    for query in ["day=2026-13-45", "day=today", "day=", "before=28/12/2026", "day=2026-12-28&before=2026-12-28"] {
        assert_eq!(code(&api.get(&format!("/api/punches?{query}")).await), (400, "bad_request"), "{query}");
    }
}

#[tokio::test]
async fn without_a_database_punches_are_unavailable() {
    let api = ApiPort::with(api_state(unreachable_database()));
    assert_eq!(code(&api.get("/api/punches").await), (503, "database_unavailable"));
}

#[sqlx::test]
async fn an_outage_that_was_not_noticed_yet_is_also_unavailable(pool: PgPool) {
    let options = (*pool.connect_options()).clone();
    let mut relay = Relay::to(&options).await;
    let database = connect(relay.options(&options), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    let api = ApiPort::with(api_state(database)).with_key(session_of(&pool, "ana", Role::Hr).await);
    relay.cut().await;
    assert_eq!(code(&api.get("/api/punches").await), (503, "database_unavailable"));
}
