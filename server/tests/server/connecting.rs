use std::time::Duration;

use server::database::{DatabaseState, MIGRATIONS, Timing};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::{Connection, PgConnection};
use tokio::net::TcpListener;

use crate::support::log::CapturedLog;
use crate::support::relay::Relay;
use crate::support::{connect, reaches};

#[test]
fn it_waits_longer_after_each_failure_up_to_ten_seconds() {
    let waits: Vec<_> = (0..40).map(|failures| Timing::default().wait_after(failures).as_secs()).collect();
    assert_eq!(waits[..6], [1, 2, 4, 8, 10, 10]);
    assert_eq!(waits.last(), Some(&10));
}

#[test]
fn a_lost_database_is_noticed_within_ten_seconds() {
    let timing = Timing::default();
    assert!(timing.check_every + timing.answer_within < Duration::from_secs(10));
}

#[sqlx::test(migrations = false)]
async fn it_connects_when_the_database_starts_later(_: PgPoolOptions, options: PgConnectOptions) {
    let mut relay = Relay::to(&options).await;
    relay.cut().await;
    let database = connect(relay.options(&options), &MIGRATIONS);
    reaches(&database, DatabaseState::Unavailable).await;
    relay.restore().await;
    reaches(&database, DatabaseState::Connected).await;
}

#[sqlx::test(migrations = false)]
async fn it_connects_again_after_losing_the_database(_: PgPoolOptions, options: PgConnectOptions) {
    let mut relay = Relay::to(&options).await;
    let database = connect(relay.options(&options), &MIGRATIONS);
    for _ in 0..2 {
        reaches(&database, DatabaseState::Connected).await;
        sqlx::query("SELECT 1").execute(database.pool().unwrap()).await.unwrap();
        relay.cut().await;
        reaches(&database, DatabaseState::Unavailable).await;
        assert!(database.pool().is_none());
        relay.restore().await;
    }
}

#[sqlx::test(migrations = false)]
async fn a_refused_user_is_logged_once_without_the_password(_: PgPoolOptions, options: PgConnectOptions) {
    let log = CapturedLog::start();
    let database = connect(options.password("s3cr3t-word"), &MIGRATIONS);
    reaches(&database, DatabaseState::Unavailable).await;
    tokio::time::sleep(Duration::from_millis(200)).await;

    let text = log.text();
    assert_eq!(text.matches("it refused the user or the password").count(), 1, "{text}");
    assert!(!text.contains("s3cr3t-word") && !text.contains("postgres://"), "{text}");
}

#[tokio::test]
async fn a_database_that_does_not_answer_is_unavailable() {
    let silent = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = silent.local_addr().unwrap().port();
    let database = connect(PgConnectOptions::new_without_pgpass().host("127.0.0.1").port(port), &MIGRATIONS);
    assert_eq!(database.status().state, DatabaseState::Connecting);
    reaches(&database, DatabaseState::Unavailable).await;
}

#[sqlx::test(migrations = false)]
async fn closing_leaves_no_connection_open(_: PgPoolOptions, options: PgConnectOptions) {
    let database = connect(options.clone(), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    sqlx::query("SELECT 1").execute(database.pool().unwrap()).await.unwrap();
    database.close().await;

    let mut observer = PgConnection::connect_with(&options).await.unwrap();
    tokio::time::sleep(Duration::from_millis(200)).await;
    let others = "SELECT count(*) FROM pg_stat_activity \
        WHERE datname = current_database() AND pid <> pg_backend_pid()";
    let open: i64 = sqlx::query_scalar(others).fetch_one(&mut observer).await.unwrap();
    assert_eq!(open, 0);
}
