//! What the clients are told as terminals make contact and send punches.

use std::time::Duration;

use chrono::{NaiveDateTime, TimeDelta};
use serde_json::json;
use server::database::{DatabaseState, MIGRATIONS};
use server::events::EventBus;
use server::terminals::{Watcher, block};
use sqlx::PgPool;

use crate::support::api_side::{events_so_far, next_event};
use crate::support::people::actor_in;
use crate::support::data::approved_terminal;
use crate::support::relay::Relay;
use crate::support::terminal_side::TerminalsPort;
use crate::support::{connect, reaches};

const ATTLOG: &str = "/iclock/cdata?SN=SIM0001&table=ATTLOG";
const OFTEN: Duration = Duration::from_millis(20);

async fn goes_silent(pool: &PgPool) {
    let six_minutes_ago = "UPDATE terminals SET last_contact_at = now() - interval '6 minutes'";
    sqlx::query(six_minutes_ago).execute(pool).await.unwrap();
}

#[sqlx::test]
async fn an_upload_with_new_punches_is_one_event_with_its_days(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let mut events = port.events.subscribe().1;
    let upload =
        "40961\t2026-12-28 08:33:10\t0\t1\n40961\t2026-12-26 08:30:00\t0\t1\n8\t2026-12-28 08:34:00\t0\t1";
    port.post(ATTLOG, upload).await;
    port.post(ATTLOG, upload).await;
    port.post(ATTLOG, "damaged").await;

    let added: Vec<_> =
        events_so_far(&mut events).into_iter().filter(|event| event.kind == "punches.added").collect();
    assert_eq!(added.len(), 1, "{added:?}");
    assert_eq!(added[0].data, json!({ "days": ["2026-12-26", "2026-12-28"] }));
}

#[sqlx::test]
async fn a_large_upload_is_one_event_with_all_its_days(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let mut events = port.events.subscribe().1;
    let start = "2026-11-01T08:00:00".parse::<NaiveDateTime>().unwrap();
    let time = |number| start + TimeDelta::days(number % 40) + TimeDelta::seconds(number);
    let upload: Vec<_> = (0..2000).map(|number| format!("17\t{}\t0\t1", time(number))).collect();
    assert_eq!(port.post(ATTLOG, upload.join("\n")).await, (200, "OK: 2000".into()));

    let added: Vec<_> =
        events_so_far(&mut events).into_iter().filter(|event| event.kind == "punches.added").collect();
    assert_eq!((added.len(), added[0].data["days"].as_array().unwrap().len()), (1, 40));
}

#[sqlx::test]
async fn each_contact_tells_how_the_terminal_is(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    let mut events = port.events.subscribe().1;
    port.get("/iclock/cdata?SN=SIM0001").await;
    let new = next_event(&mut events).await;
    assert_eq!(
        (new.kind, &new.data["serialNumber"], &new.data["status"]),
        ("terminal.changed", &json!("SIM0001"), &json!("pending"))
    );

    approved_terminal(&pool, "SIM0001").await;
    port.get("/iclock/getrequest?SN=SIM0001").await;
    let again = next_event(&mut events).await;
    assert_eq!((&again.data["status"], &again.data["connected"]), (&json!("approved"), &json!(true)));
}

#[sqlx::test]
async fn a_terminal_that_goes_silent_is_announced_once(pool: PgPool) {
    let database = connect((*pool.connect_options()).clone(), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    let events = EventBus::new(16);
    let mut received = events.subscribe().1;
    let id = approved_terminal(&pool, "SIM0001").await.id;
    let mut watcher = Watcher::new(database, events);
    watcher.look().await;
    watcher.look().await;
    assert!(events_so_far(&mut received).is_empty(), "nothing had changed yet");

    goes_silent(&pool).await;
    watcher.look().await;
    watcher.look().await;
    let announced = events_so_far(&mut received);
    assert_eq!(announced.len(), 1, "{announced:?}");
    let silent = &announced[0];
    assert_eq!(
        (silent.kind, &silent.data["id"], &silent.data["connected"]),
        ("terminal.changed", &json!(id), &json!(false))
    );
}

#[sqlx::test]
async fn a_blocked_terminal_is_not_announced_as_silent(pool: PgPool) {
    let database = connect((*pool.connect_options()).clone(), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    let events = EventBus::new(16);
    let mut received = events.subscribe().1;
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let mut watcher = Watcher::new(database, events);
    watcher.look().await;
    block(&actor_in(&pool).await, terminal.id).await.unwrap();
    watcher.look().await;
    assert!(events_so_far(&mut received).is_empty());
}

#[sqlx::test]
async fn watching_goes_on_by_itself_after_losing_the_database(pool: PgPool) {
    let options = (*pool.connect_options()).clone();
    let mut relay = Relay::to(&options).await;
    let database = connect(relay.options(&options), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    let events = EventBus::new(16);
    let mut received = events.subscribe().1;
    approved_terminal(&pool, "SIM0001").await;
    let mut watcher = Watcher::new(database.clone(), events);
    watcher.look().await;

    relay.cut().await;
    reaches(&database, DatabaseState::Unavailable).await;
    let watching = tokio::spawn(watcher.look_every(OFTEN));
    goes_silent(&pool).await;
    relay.restore().await;
    assert_eq!(next_event(&mut received).await.data["connected"], json!(false));
    watching.abort();
}
