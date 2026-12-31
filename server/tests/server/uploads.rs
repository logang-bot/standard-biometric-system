use std::time::Duration;

use server::database::{Database, DatabaseConfig, DatabaseState, MIGRATIONS, Timing};
use server::events::EventBus;
use server::receiver::{Limits, attendance};
use sqlx::PgPool;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::support::data::approved_terminal;
use crate::support::log::CapturedLog;
use crate::support::relay::Relay;
use crate::support::terminal_side::TerminalsPort;
use crate::support::{FAST, config, connect, reaches};

const ATTLOG: &str = "/iclock/cdata?SN=SIM0001&table=ATTLOG&Stamp=9999";

async fn count(pool: &PgPool, table: &'static str) -> i64 {
    let rows = match table {
        "punches" => "SELECT count(*) FROM punches",
        _ => "SELECT count(*) FROM unreadable_lines",
    };
    sqlx::query_scalar(rows).fetch_one(pool).await.unwrap()
}

#[test]
fn a_line_is_read_with_what_it_has() {
    let text =
        "17\t2026-12-28 08:33:10\t0\t1\t0\t0\r\n0008\t2026-12-28 08:34:00\n 9 \t2026-12-28 08:35:00\t\t15\n\r\n\n";
    let lines = attendance::read(text);
    let read: Vec<_> = lines
        .punches
        .iter()
        .map(|punch| (punch.employee_number.as_str(), punch.local_time.to_string(), punch.status, punch.method))
        .collect();
    let expected = [
        ("17", "2026-12-28 08:33:10".to_owned(), Some(0), Some(1)),
        ("0008", "2026-12-28 08:34:00".to_owned(), None, None),
        ("9", "2026-12-28 08:35:00".to_owned(), None, Some(15)),
    ];
    assert_eq!(read, expected);
    assert_eq!((lines.unreadable.len(), lines.discarded, lines.count()), (0, 0, 3));
}

#[test]
fn a_line_that_is_not_a_punch_is_kept_as_it_came() {
    let damaged = [
        "17\t2026-13-45 08:00:00\t0\t1",
        "without tabs",
        "\t2026-12-28 08:00:00\t0\t1",
        "17\t2026-12-28 08:00\t0\t1",
        "17\t2026-12-28 08:00:00\tentry\t1",
        "17\t2026-12-28 08:00:00\t99999\t1",
    ];
    let lines = attendance::read(&damaged.join("\n"));
    assert_eq!(lines.unreadable, damaged);
    assert_eq!((lines.punches.len(), lines.count()), (0, 6));
}

#[test]
fn a_line_that_is_too_long_is_discarded() {
    let longest = format!("{}é", "x".repeat(199));
    let lines = attendance::read(&format!("{longest}\n{longest}x\n"));
    assert_eq!((lines.unreadable, lines.discarded), (vec![longest], 1));
}

#[test]
fn a_character_that_the_database_cannot_store_is_replaced() {
    let lines = attendance::read("1\07\t2026-12-28 08:33:10\t0\t1");
    assert_eq!(lines.unreadable, ["1\u{FFFD}7\t2026-12-28 08:33:10\t0\t1"]);
}

#[sqlx::test]
async fn ok_with_the_count_means_that_everything_is_saved(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let three = "17\t2026-12-28 08:33:10\t0\t1\n8\t2026-12-28 08:34:00\t0\t15\n4\t2026-12-28 08:35:00\t0\t1\n";
    assert_eq!(port.post(ATTLOG, three).await, (200, "OK: 3".into()));
    assert_eq!(count(&pool, "punches").await, 3);
    let with_aspx = ATTLOG.replace("cdata", "cdata.aspx");
    assert_eq!(port.post(&with_aspx, three).await, (200, "OK: 3".into()));
    assert_eq!(count(&pool, "punches").await, 3);
    assert_eq!(port.post(ATTLOG, "").await, (200, "OK: 0".into()));
}

#[sqlx::test]
async fn a_damaged_line_does_not_stop_the_others(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let upload =
        b"17\t2026-12-28 08:33:10\t0\t1\n17\t2026-13-45 08:00:00\t0\t1\n\xff\xfe\n8\t2026-12-28 08:35:00\t0\t1\n";
    assert_eq!(port.post(ATTLOG, upload.to_vec()).await, (200, "OK: 4".into()));
    assert_eq!((count(&pool, "punches").await, count(&pool, "unreadable_lines").await), (2, 2));
}

#[sqlx::test]
async fn a_failure_in_the_middle_saves_nothing(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let ten: Vec<_> = (0..10).map(|number| format!("{number}\t2026-12-28 08:33:10\t0\t1")).collect();
    let fails_at_the_sixth = "ALTER TABLE punches ADD CONSTRAINT for_this_test CHECK (employee_number <> '5')";
    sqlx::query(fails_at_the_sixth).execute(&pool).await.unwrap();
    assert_eq!(port.post(ATTLOG, ten.join("\n")).await, (500, "ERROR".into()));
    assert_eq!(count(&pool, "punches").await, 0);

    let fails_after_the_punches = "ALTER TABLE unreadable_lines ADD CONSTRAINT for_this_test CHECK (false)";
    sqlx::query(fails_after_the_punches).execute(&pool).await.unwrap();
    assert_eq!(port.post(ATTLOG, "17\t2026-12-28 08:33:10\t0\t1\ndamaged").await, (500, "ERROR".into()));
    assert_eq!(count(&pool, "punches").await, 0);
}

#[sqlx::test]
async fn an_upload_refused_during_an_outage_is_saved_when_it_is_sent_again(pool: PgPool) {
    let options = (*pool.connect_options()).clone();
    let mut relay = Relay::to(&options).await;
    let port = TerminalsPort::new(connect(relay.options(&options), &MIGRATIONS), Limits::default());
    reaches(&port.database, DatabaseState::Connected).await;
    approved_terminal(&pool, "SIM0001").await;

    relay.cut().await;
    let upload = "17\t2026-12-28 08:33:10\t0\t1\n8\t2026-12-28 08:34:00\t0\t1";
    assert_eq!(port.post(ATTLOG, upload).await, (503, "ERROR".into()));
    reaches(&port.database, DatabaseState::Unavailable).await;
    assert_eq!(port.post(ATTLOG, upload).await, (503, "ERROR".into()));
    assert_eq!(count(&pool, "punches").await, 0);

    relay.restore().await;
    reaches(&port.database, DatabaseState::Connected).await;
    assert_eq!(port.post(ATTLOG, upload).await, (200, "OK: 2".into()));
    assert_eq!(count(&pool, "punches").await, 2);
}

#[sqlx::test]
async fn a_failed_save_checks_the_database_at_once(_: PgPoolOptions, options: PgConnectOptions) {
    let mut relay = Relay::to(&options).await;
    let never_by_itself = Timing { check_every: Duration::from_secs(3600), ..FAST };
    let through_relay = DatabaseConfig { timing: never_by_itself, ..config(relay.options(&options), &MIGRATIONS) };
    let port = TerminalsPort::new(Database::connect(through_relay, EventBus::new(16)), Limits::default());
    reaches(&port.database, DatabaseState::Connected).await;

    relay.cut().await;
    assert_eq!(port.post(ATTLOG, "").await.0, 503);
    reaches(&port.database, DatabaseState::Unavailable).await;
}

/// The content of every table, as text.
async fn everything_stored(pool: &PgPool) -> String {
    let tables = "SELECT table_name::text FROM information_schema.tables WHERE table_schema = 'public'";
    let tables: Vec<String> = sqlx::query_scalar(tables).fetch_all(pool).await.unwrap();
    let mut stored = String::new();
    for table in tables {
        let rows = sqlx::AssertSqlSafe(format!("SELECT COALESCE(string_agg(t::text, ' '), '') FROM {table} t"));
        stored += &sqlx::query_scalar::<_, String>(rows).fetch_one(pool).await.unwrap();
    }
    stored
}

#[sqlx::test]
async fn what_is_not_a_punch_is_thrown_away_and_never_logged(pool: PgPool) {
    let log = CapturedLog::start();
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let messages = [
        ("OPERLOG", "FP PIN=17\tFID=1\tSize=20\tValid=1\tTMP=SW52ZW50ZWQ"),
        ("OPERLOG", "OPLOG 4\t0\t2026-12-28 08:00:00\tSW52ZW50ZWQ"),
        ("BIODATA", "BIODATA Pin=17\tTmp=SW52ZW50ZWQ"),
        ("SW52ZW50ZWQ%20", "anything SW52ZW50ZWQ"),
    ];
    for (table, content) in messages {
        let path = format!("/iclock/cdata?SN=SIM0001&table={table}&Stamp=1");
        assert_eq!(port.post(&path, content).await, (200, "OK".into()), "{table}");
    }
    assert_eq!(port.post("/iclock/cdata?SN=SIM0001", "SW52ZW50ZWQ").await, (200, "OK".into()));
    assert!(log.text().contains("SIM0001") && log.text().contains("OPERLOG"), "{}", log.text());
    assert!(!log.text().contains("SW52ZW50ZWQ"), "{}", log.text());
    let stored = everything_stored(&pool).await;
    assert!(stored.contains("SIM0001") && !stored.contains("SW52ZW50ZWQ"), "{stored}");
}

#[sqlx::test]
async fn the_log_has_the_counts_but_no_number_and_no_time(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    port.post(ATTLOG, "40961\t2026-12-28 08:33:10\t0\t1").await;
    let log = CapturedLog::start();
    let too_long = "9".repeat(2000);
    port.post(
        ATTLOG,
        format!("40961\t2026-12-28 08:33:10\t0\t1\n40962\t2026-12-28 08:47:00\t0\t1\ndamaged\n{too_long}"),
    )
    .await;

    let text = log.text();
    for expected in ["SIM0001", "new=1", "repeated=1", "unreadable=1", "discarded=1"] {
        assert!(text.contains(expected), "{expected} is not in {text}");
    }
    for private in ["4096", "08:33", "08:47", "damaged", "9999999"] {
        assert!(!text.contains(private), "{private} is in {text}");
    }
    assert!(!everything_stored(&pool).await.contains("9999999"));
}

#[sqlx::test]
async fn an_upload_over_5_mb_is_refused_but_other_data_is_only_thrown_away(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let line = "17\t2026-12-28 08:33:10\t0\t1\n";
    let six_mb = line.repeat(6 * 1024 * 1024 / line.len());
    let log = CapturedLog::start();
    assert_eq!(port.post(ATTLOG, six_mb.clone()).await, (413, "ERROR".into()));
    assert!(log.text().contains("SIM0001") && log.text().contains("too large"), "{}", log.text());
    assert_eq!(count(&pool, "punches").await, 0);
    assert_eq!(port.post("/iclock/cdata?SN=SIM0001&table=ATTPHOTO", six_mb).await, (200, "OK".into()));
    assert_eq!(port.post(ATTLOG, line).await, (200, "OK: 1".into()));
}
