//! What each client of the live channel gets, depending on its session.

use std::time::Duration;

use futures_util::SinkExt;
use serde_json::{Value, json};
use server::access::{SessionKey, session};
use server::api::ApiState;
use server::database::{DatabaseState, MIGRATIONS};
use server::events::{DATABASE_CHANGED, EventBus, PUNCHES_ADDED, TERMINAL_CHANGED, USERS_CHANGED};
use server::users::{self, Role, UserChanges, announce, notify};
use sqlx::PgPool;
use tokio_tungstenite::tungstenite::Message;

use crate::support::channel::{Client, greeted_client, next_event, open, says_nothing};
use crate::support::people::{DEACTIVATE, MAKE_TEMPORARY, actor_in, change_user, insert_user, session_of};
use crate::support::relay::Relay;
use crate::support::{api_state, connect, reaches};

async fn connected(pool: &PgPool) -> ApiState {
    let database = connect((*pool.connect_options()).clone(), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    api_state(database)
}

async fn say(client: &mut Client, text: String) {
    client.send(Message::text(text)).await.unwrap();
}

async fn send_key(client: &mut Client, key: &SessionKey) {
    say(client, json!({ "type": "session", "key": key }).to_string()).await;
}

/// A client whose session has already started.
async fn client_of(state: &ApiState, key: &SessionKey) -> Client {
    let mut client = greeted_client(&open(state).await).await;
    send_key(&mut client, key).await;
    assert_eq!(next_event(&mut client).await["type"], "session.started");
    client
}

fn publish_all(events: &EventBus) {
    for topic in [PUNCHES_ADDED, TERMINAL_CHANGED, USERS_CHANGED, DATABASE_CHANGED] {
        events.publish(topic, json!({ "state": "connected" }));
    }
}

/// Everything until the last of `publish_all`, which everyone gets.
async fn received(client: &mut Client) -> Vec<Value> {
    let mut kinds = Vec::new();
    while kinds.last() != Some(&json!("database.changed")) {
        kinds.push(next_event(client).await["type"].clone());
    }
    kinds
}

/// Changes the user, and tells their clients as the API does.
async fn change(state: &ApiState, username: &str, change: &'static str) {
    let pool = state.pool().unwrap();
    let id = sqlx::query_scalar("SELECT id FROM users WHERE username = $1").bind(username);
    let id: i64 = id.fetch_one(pool).await.unwrap();
    change_user(pool, username, change).await;
    notify(&state.events, id);
}

#[sqlx::test]
async fn each_client_gets_only_what_it_may_see(pool: PgPool) {
    let state = connected(&pool).await;
    let mut nobody = greeted_client(&open(&state).await).await;
    let mut hr = client_of(&state, &session_of(&pool, "luis", Role::Hr).await).await;
    let mut admin = client_of(&state, &session_of(&pool, "ana", Role::Admin).await).await;
    let key = session_of(&pool, "marta", Role::Admin).await;
    change_user(&pool, "marta", MAKE_TEMPORARY).await;
    let mut temporary = client_of(&state, &key).await;

    publish_all(&state.events);
    assert_eq!(received(&mut nobody).await, ["database.changed"]);
    assert_eq!(received(&mut temporary).await, ["database.changed"]);
    assert_eq!(received(&mut hr).await, ["punches.added", "terminal.changed", "database.changed"]);
    let everything = ["punches.added", "terminal.changed", "users.changed", "database.changed"];
    assert_eq!(received(&mut admin).await, everything);
}

#[sqlx::test]
async fn a_session_starts_with_its_user(pool: PgPool) {
    let state = connected(&pool).await;
    let key = session_of(&pool, "ana", Role::Hr).await;
    let mut client = greeted_client(&open(&state).await).await;
    send_key(&mut client, &key).await;
    let started = next_event(&mut client).await;
    let user = session::find(&pool, &key).await.unwrap().unwrap().user;
    assert_eq!(started, json!({ "seq": 0, "type": "session.started", "data": user }));
}

#[sqlx::test]
async fn a_key_that_is_not_of_an_open_session_ends_at_once(pool: PgPool) {
    let state = connected(&pool).await;
    let ended = session_of(&pool, "ana", Role::Hr).await;
    session::end(&pool, session::find(&pool, &ended).await.unwrap().unwrap().id).await.unwrap();
    let mut client = greeted_client(&open(&state).await).await;
    for key in [ended, SessionKey::from("invented")] {
        send_key(&mut client, &key).await;
        assert_eq!(next_event(&mut client).await["type"], "session.ended");
    }
    publish_all(&state.events);
    assert_eq!(received(&mut client).await, ["database.changed"]);
}

#[sqlx::test]
async fn what_is_not_expected_is_ignored_and_something_too_long_disconnects(pool: PgPool) {
    let state = connected(&pool).await;
    let mut client = greeted_client(&open(&state).await).await;
    for text in ["not json", "{}", r#"{ "type": "other" }"#, r#"{ "type": "session", "key": 7 }"#] {
        say(&mut client, text.into()).await;
    }
    says_nothing(&mut client).await;
    send_key(&mut client, &SessionKey::from("a".repeat(5000).as_str())).await;
    let last = tokio::time::timeout(Duration::from_secs(5), futures_util::StreamExt::next(&mut client)).await;
    assert!(!matches!(last.expect("it is still connected"), Some(Ok(Message::Text(_)))));
}

async fn assert_ended(state: &ApiState, client: &mut Client) {
    assert_eq!(next_event(client).await["type"], "session.ended");
    publish_all(&state.events);
    assert_eq!(received(client).await, ["database.changed"]);
}

#[sqlx::test]
async fn the_end_of_a_session_is_told_whatever_the_reason(pool: PgPool) {
    let state = connected(&pool).await;
    let actor = actor_in(&pool).await;
    let key = session_of(&pool, "ana", Role::Hr).await;
    let id = insert_user(&pool, "ana", Role::Hr).await;
    let mut client = client_of(&state, &key).await;
    session::end(&pool, session::find(&pool, &key).await.unwrap().unwrap().id).await.unwrap();
    notify(&state.events, id);
    assert_ended(&state, &mut client).await;

    let mut client = client_of(&state, &session_of(&pool, "ana", Role::Hr).await).await;
    let off = UserChanges { active: Some(false), ..UserChanges::default() };
    announce(&state.events, &users::change(&actor, id, &off).await.unwrap().user);
    assert_ended(&state, &mut client).await;

    let mut client = client_of(&state, &session_of(&pool, "luis", Role::Hr).await).await;
    let luis = insert_user(&pool, "luis", Role::Hr).await;
    announce(&state.events, &users::give_temporary_password(&actor, luis, "hash").await.unwrap());
    assert_ended(&state, &mut client).await;
}

#[sqlx::test]
async fn a_change_of_the_user_is_told_only_to_them(pool: PgPool) {
    let state = connected(&pool).await;
    let mut ana = client_of(&state, &session_of(&pool, "ana", Role::Admin).await).await;
    let mut luis = client_of(&state, &session_of(&pool, "luis", Role::Hr).await).await;
    let demoted = "UPDATE users SET role = 'hr', name = 'Ana Rojas' WHERE username = $1";
    change(&state, "ana", demoted).await;
    let changed = next_event(&mut ana).await;
    let shown = (&changed["type"], &changed["data"]["role"], &changed["data"]["name"]);
    assert_eq!(shown, (&json!("session.changed"), &json!("hr"), &json!("Ana Rojas")));

    notify(&state.events, insert_user(&pool, "ana", Role::Hr).await);
    publish_all(&state.events);
    let hr = ["punches.added", "terminal.changed", "database.changed"];
    assert_eq!(received(&mut ana).await, hr, "looking again without a change says nothing");
    assert_eq!(received(&mut luis).await, hr);
}

#[sqlx::test]
async fn it_ends_by_itself_when_its_time_passes(pool: PgPool) {
    let state = connected(&pool).await;
    let key = session_of(&pool, "ana", Role::Hr).await;
    let mut client = greeted_client(&open(&state).await).await;
    let soon = "UPDATE sessions SET expires_at = now() + interval '2 seconds'";
    sqlx::query(soon).execute(&pool).await.unwrap();
    send_key(&mut client, &key).await;
    assert_eq!(next_event(&mut client).await["type"], "session.started");
    assert_eq!(next_event(&mut client).await["type"], "session.ended");
}

#[sqlx::test]
async fn a_client_that_fell_behind_learns_that_its_session_ended(pool: PgPool) {
    let state = ApiState { events: EventBus::new(4), ..connected(&pool).await };
    let mut slow = client_of(&state, &session_of(&pool, "ana", Role::Hr).await).await;
    change(&state, "ana", DEACTIVATE).await;
    (0..50).for_each(|_| state.events.publish(PUNCHES_ADDED, json!({})));
    assert_eq!(next_event(&mut slow).await["type"], "session.ended");
    assert_eq!(next_event(&mut slow).await["type"], "resync");
    publish_all(&state.events);
    assert_eq!(received(&mut slow).await, ["database.changed"]);
}

#[sqlx::test]
async fn a_key_sent_during_an_outage_starts_when_the_database_returns(pool: PgPool) {
    let options = (*pool.connect_options()).clone();
    let key = session_of(&pool, "ana", Role::Hr).await;
    let mut relay = Relay::to(&options).await;
    let events = EventBus::new(16);
    let config = crate::support::config(relay.options(&options), &MIGRATIONS);
    let database = server::database::Database::connect(config, events.clone());
    reaches(&database, DatabaseState::Connected).await;
    relay.cut().await;
    reaches(&database, DatabaseState::Unavailable).await;
    let mut client = greeted_client(&open(&ApiState { events, ..api_state(database) }).await).await;
    send_key(&mut client, &key).await;
    says_nothing(&mut client).await;

    relay.restore().await;
    assert_eq!(next_event(&mut client).await["type"], "database.changed");
    assert_eq!(next_event(&mut client).await["type"], "session.started");
}
