use std::time::Duration;

use axum::http::HeaderValue;
use futures_util::StreamExt;
use serde_json::{Value, json};
use server::api::{ApiState, router};
use server::database::{Database, DatabaseState, MIGRATIONS};
use server::events::EventBus;
use server::startup::{RunningServer, serve};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use tokio::net::{TcpListener, TcpStream};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::{Error, Message};
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

use crate::support::relay::Relay;
use crate::support::{api_state, config, reaches, unreachable_database};

type Client = WebSocketStream<MaybeTlsStream<TcpStream>>;

async fn open(state: &ApiState) -> RunningServer {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    serve(listener, router(state.clone()), state.database.clone())
}

async fn client_from(server: &RunningServer, origin: &'static str) -> Result<Client, Error> {
    let mut request = format!("ws://{}/api/events", server.address).into_client_request().unwrap();
    request.headers_mut().insert("origin", HeaderValue::from_static(origin));
    connect_async(request).await.map(|(client, _)| client)
}

async fn client(server: &RunningServer) -> Client {
    client_from(server, "tauri://localhost").await.unwrap()
}

async fn next(client: &mut Client) -> Message {
    let waiting = tokio::time::timeout(Duration::from_secs(5), client.next());
    waiting.await.expect("no message arrived").unwrap().unwrap()
}

async fn next_event(client: &mut Client) -> Value {
    serde_json::from_str(next(client).await.to_text().unwrap()).unwrap()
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
    state.events.publish("before", json!({}));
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
async fn every_client_gets_the_events_in_order_and_a_late_one_only_the_new() {
    let state = without_database().await;
    let server = open(&state).await;
    let mut early = [client(&server).await, client(&server).await];
    for client in &mut early {
        assert_eq!(next_event(client).await["type"], "hello");
    }
    state.events.publish("first", json!({ "n": 1 }));
    state.events.publish("second", json!({ "n": 2 }));
    for client in &mut early {
        assert_eq!(next_event(client).await, json!({ "seq": 1, "type": "first", "data": { "n": 1 } }));
        assert_eq!(next_event(client).await, json!({ "seq": 2, "type": "second", "data": { "n": 2 } }));
    }

    let mut late = client(&server).await;
    assert_eq!(next_event(&mut late).await["type"], "hello");
    state.events.publish("third", json!({}));
    assert_eq!(next_event(&mut late).await["type"], "third");
}

#[tokio::test]
async fn a_client_that_falls_behind_gets_resync_and_only_later_events() {
    let state = ApiState { events: EventBus::new(4), ..without_database().await };
    let server = open(&state).await;
    let mut slow = client(&server).await;
    assert_eq!(next_event(&mut slow).await["type"], "hello");

    (0..50).for_each(|n| state.events.publish("many", json!({ "n": n })));
    let resync = next_event(&mut slow).await;
    assert_eq!((&resync["type"], &resync["seq"]), (&json!("resync"), &json!(50)));
    state.events.publish("later", json!({}));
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
    let mut client = client(&open(&ApiState { events, ..api_state(database) }).await).await;
    assert_eq!(next_event(&mut client).await["data"]["database"]["state"], "connected");

    relay.cut().await;
    let lost = next_event(&mut client).await;
    assert_eq!((&lost["type"], &lost["data"]), (&json!("database.changed"), &json!({ "state": "unavailable" })));
    relay.restore().await;
    let back = next_event(&mut client).await;
    assert_eq!(back["data"], json!({ "state": "connected", "schemaVersion": 1 }));
}
