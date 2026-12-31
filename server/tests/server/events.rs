use std::time::Duration;

use serde_json::{Value, json};
use server::api::ApiState;
use server::database::{Database, DatabaseState, MIGRATIONS};
use server::events::{Audience, EventBus, Topic};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use tokio_tungstenite::tungstenite::Error;

use crate::support::channel::{Client, client, client_from, greeted_client, next, next_event, open};
use crate::support::relay::Relay;
use crate::support::{api_state, config, newest_version, reaches, unreachable_database};

fn about(kind: &'static str) -> Topic {
    Topic::new(kind, Audience::Everyone)
}

async fn without_database() -> ApiState {
    let database = unreachable_database();
    reaches(&database, DatabaseState::Unavailable).await;
    api_state(database)
}

#[tokio::test]
async fn hello_comes_first_with_the_version_and_the_database() {
    let state = without_database().await;
    let server = open(&state).await;
    state.events.publish(about("before"), json!({}));
    let hello = next_event(&mut client(&server).await).await;
    let data = json!({ "version": server::VERSION, "database": { "state": "unavailable" } });
    assert_eq!(hello, json!({ "seq": 1, "type": "hello", "data": data }));
}

#[tokio::test]
async fn another_web_page_is_refused() {
    let server = open(&without_database().await).await;
    let refused = client_from(&server, "http://example.com").await;
    assert!(matches!(refused, Err(Error::Http(response)) if response.status() == 403));
}

#[tokio::test]
async fn every_client_gets_the_events_in_order() {
    let state = without_database().await;
    let server = open(&state).await;
    let mut clients = [greeted_client(&server).await, greeted_client(&server).await];
    state.events.publish(about("first"), json!({ "n": 1 }));
    state.events.publish(about("second"), json!({ "n": 2 }));
    for client in &mut clients {
        assert_eq!(next_event(client).await, json!({ "seq": 1, "type": "first", "data": { "n": 1 } }));
        assert_eq!(next_event(client).await, json!({ "seq": 2, "type": "second", "data": { "n": 2 } }));
    }
}

#[tokio::test]
async fn a_late_client_only_gets_the_new_events() {
    let state = without_database().await;
    let server = open(&state).await;
    state.events.publish(about("early"), json!({}));
    let mut late = greeted_client(&server).await;
    state.events.publish(about("new"), json!({}));
    assert_eq!(next_event(&mut late).await["type"], "new");
}

#[tokio::test]
async fn a_client_that_falls_behind_gets_resync_and_only_later_events() {
    let state = ApiState { events: EventBus::new(4), ..without_database().await };
    let server = open(&state).await;
    let mut slow = greeted_client(&server).await;

    (0..50).for_each(|n| state.events.publish(about("many"), json!({ "n": n })));
    let resync = next_event(&mut slow).await;
    assert_eq!((&resync["type"], &resync["seq"]), (&json!("resync"), &json!(50)));
    state.events.publish(about("later"), json!({}));
    assert_eq!(next_event(&mut slow).await, json!({ "seq": 51, "type": "later", "data": {} }));
}

#[tokio::test]
async fn a_quiet_connection_is_pinged() {
    let state = ApiState { ping_every: Duration::from_millis(50), ..without_database().await };
    let mut quiet = client(&open(&state).await).await;
    assert!(next(&mut quiet).await.is_text());
    assert!(next(&mut quiet).await.is_ping());
}

#[sqlx::test(migrations = false)]
async fn each_change_of_the_database_is_an_event(_: PgPoolOptions, options: PgConnectOptions) {
    let mut relay = Relay::to(&options).await;
    let events = EventBus::new(16);
    let database = Database::connect(config(relay.options(&options), &MIGRATIONS), events.clone());
    reaches(&database, DatabaseState::Connected).await;
    let mut client = greeted_client(&open(&ApiState { events, ..api_state(database) }).await).await;

    relay.cut().await;
    assert_eq!(next_change(&mut client).await, json!({ "state": "unavailable" }));
    relay.restore().await;
    assert_eq!(next_change(&mut client).await, json!({ "state": "connected", "schemaVersion": newest_version() }));
}

async fn next_change(client: &mut Client) -> Value {
    let event = next_event(client).await;
    assert_eq!(event["type"], "database.changed");
    event["data"].clone()
}
