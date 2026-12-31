use chrono::{DateTime, NaiveDate, TimeDelta, Utc};
use server::punches::{Kind, Method, NewPunch, Upload, of_day, of_last_day_before, of_today, save_upload};
use sqlx::PgPool;

use crate::support::data::{approved_terminal, punch, save};

fn day(text: &str) -> NaiveDate {
    text.parse().unwrap()
}

/// The numbers and times of a day, in the order the page shows them.
async fn times_of(pool: &PgPool, text: &str) -> Vec<String> {
    let punches = of_day(pool, day(text)).await.unwrap().punches;
    punches
        .iter()
        .map(|punch| format!("{} {}", punch.employee_number, punch.local_time.format("%H:%M:%S")))
        .collect()
}

async fn count(pool: &PgPool) -> i64 {
    sqlx::query_scalar("SELECT count(*) FROM punches").fetch_one(pool).await.unwrap()
}

#[sqlx::test]
async fn the_database_refuses_to_alter_a_punch(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    save(&pool, &terminal, &[punch("17", "2026-12-28T08:33:10")]).await;
    let attempts = [
        "UPDATE punches SET local_time = '2026-12-28 08:00:00'",
        "DELETE FROM punches",
        "TRUNCATE punches",
        "TRUNCATE terminals CASCADE",
    ];
    for attempt in attempts {
        let refused = sqlx::query(attempt).execute(&pool).await.unwrap_err().to_string();
        assert!(refused.contains("never changed or deleted"), "{attempt}: {refused}");
    }
    assert_eq!(times_of(&pool, "2026-12-28").await, ["17 08:33:10"]);
}

#[sqlx::test]
async fn a_punch_keeps_what_the_terminal_sent_and_its_exact_instant(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let sent = NewPunch { status: Some(9), method: Some(25), ..punch("0017", "2026-12-28T08:33:10") };
    let without_codes = NewPunch { status: None, method: None, ..punch("99999", "2026-12-28T08:40:00") };
    save(&pool, &terminal, &[sent, without_codes]).await;

    let kept =
        "SELECT terminal_id, employee_number, local_time::text, instant, status, method FROM punches ORDER BY id";
    type Kept = (i64, String, String, DateTime<Utc>, Option<i16>, Option<i16>);
    let kept: Vec<Kept> = sqlx::query_as(kept).fetch_all(&pool).await.unwrap();
    let instant = "2026-12-28T12:33:10Z".parse().unwrap();
    assert_eq!(kept[0], (terminal.id, "0017".into(), "2026-12-28 08:33:10".into(), instant, Some(9), Some(25)));
    assert_eq!((kept[1].4, kept[1].5), (None, None));
}

#[sqlx::test]
async fn a_punch_is_shown_with_names_instead_of_codes(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let codes = [(5, 15), (4, 4), (3, 1), (2, 0), (1, 1), (0, 1), (9, 25)];
    let punches: Vec<_> = (0..)
        .zip(codes)
        .map(|(minute, (status, method))| NewPunch {
            status: Some(status),
            method: Some(method),
            ..punch("17", &format!("2026-12-28T08:0{minute}:00"))
        })
        .collect();
    save(&pool, &terminal, &punches).await;

    let shown = of_day(&pool, day("2026-12-28")).await.unwrap().punches;
    assert!(shown.iter().all(|punch| punch.terminal_name == "Terminal SIM0001"));
    let names: Vec<_> = shown.iter().rev().map(|punch| (punch.kind, punch.method)).collect();
    let expected = [
        (Kind::OvertimeOut, Method::Face),
        (Kind::OvertimeIn, Method::Card),
        (Kind::BreakIn, Method::Fingerprint),
        (Kind::BreakOut, Method::Password),
        (Kind::Exit, Method::Fingerprint),
        (Kind::Entry, Method::Fingerprint),
        (Kind::Other, Method::Other),
    ];
    assert_eq!(names, expected);
}

#[sqlx::test]
async fn a_punch_received_again_is_saved_once(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let first = save(&pool, &terminal, &[punch("17", "2026-12-28T08:33:10")]).await;
    assert_eq!((first.new, first.repeated, first.days), (1, 0, vec![day("2026-12-28")]));
    let again =
        save(&pool, &terminal, &[punch("17", "2026-12-28T08:33:10"), punch("8", "2026-12-28T08:34:00")]).await;
    assert_eq!((again.new, again.repeated), (1, 1));
    let only_repeated = save(&pool, &terminal, &[punch("17", "2026-12-28T08:33:10")]).await;
    assert_eq!((only_repeated.new, only_repeated.repeated, only_repeated.days), (0, 1, vec![]));
    assert_eq!(count(&pool).await, 2);
}

#[sqlx::test]
async fn the_same_line_twice_in_one_upload_is_one_punch(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let without_status = NewPunch { status: None, ..punch("8", "2026-12-28T08:33:10") };
    let twice = [
        punch("17", "2026-12-28T08:33:10"),
        punch("17", "2026-12-28T08:33:10"),
        without_status.clone(),
        without_status,
    ];
    let saved = save(&pool, &terminal, &twice).await;
    assert_eq!((saved.new, saved.repeated), (2, 2));
}

#[sqlx::test]
async fn another_second_kind_or_terminal_is_another_punch(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let first = punch("17", "2026-12-28T08:33:10");
    let as_exit = NewPunch { status: Some(1), ..first.clone() };
    let saved = save(&pool, &terminal, &[first.clone(), punch("17", "2026-12-28T08:33:12"), as_exit]).await;
    assert_eq!(saved.new, 3);
    let other = approved_terminal(&pool, "SIM0002").await;
    assert_eq!(save(&pool, &other, &[first]).await.new, 1);
}

#[sqlx::test]
async fn two_uploads_at_once_save_each_punch_once(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let punches: Vec<_> = (10..60).map(|second| punch("17", &format!("2026-12-28T08:33:{second}"))).collect();
    let (one, other) = tokio::join!(save(&pool, &terminal, &punches), save(&pool, &terminal, &punches));
    assert_eq!((one.new + other.new, count(&pool).await), (50, 50));
}

#[sqlx::test]
async fn an_upload_of_2000_punches_gives_each_of_its_days_once(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let start = "2026-11-01T08:00:00".parse::<chrono::NaiveDateTime>().unwrap();
    let punches: Vec<_> = (0..2000)
        .map(|number| NewPunch {
            local_time: start + TimeDelta::days(number % 40) + TimeDelta::seconds(number),
            ..punch("17", "2026-11-01T08:00:00")
        })
        .collect();
    let saved = save(&pool, &terminal, &punches).await;
    assert_eq!((saved.new, saved.days.len()), (2000, 40));
    assert_eq!((saved.days[0], saved.days[39]), (day("2026-11-01"), day("2026-12-10")));
}

#[sqlx::test]
async fn unreadable_lines_are_kept_apart(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let unreadable = ["17\t2026-13-45 08:00:00\t0\t1".to_owned()];
    let upload = Upload {
        terminal_id: terminal.id,
        punches: &[punch("8", "2026-12-28T08:33:10")],
        unreadable: &unreadable,
    };
    save_upload(&pool, &upload).await.unwrap();
    let kept: Vec<(i64, String)> =
        sqlx::query_as("SELECT terminal_id, line FROM unreadable_lines").fetch_all(&pool).await.unwrap();
    assert_eq!(kept, [(terminal.id, unreadable[0].clone())]);
    assert_eq!(count(&pool).await, 1);
}

#[sqlx::test]
async fn a_day_has_its_own_punches_with_the_newest_first(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let around_midnight = [punch("17", "2026-12-27T23:58:00"), punch("8", "2026-12-28T00:03:00")];
    save(&pool, &terminal, &around_midnight).await;
    save(&pool, &terminal, &[punch("4", "2026-12-28T08:30:00"), punch("5", "2026-12-28T08:40:00")]).await;
    save(&pool, &terminal, &[punch("6", "2026-12-28T08:35:00")]).await;
    assert_eq!(times_of(&pool, "2026-12-28").await, ["5 08:40:00", "6 08:35:00", "4 08:30:00", "8 00:03:00"]);
    assert_eq!(times_of(&pool, "2026-12-27").await, ["17 23:58:00"]);
}

#[sqlx::test]
async fn today_is_the_day_in_bolivia(pool: PgPool) {
    let now_in_bolivia = (Utc::now() - TimeDelta::hours(4)).naive_utc();
    let empty = of_today(&pool).await.unwrap();
    assert_eq!((empty.day, empty.punches.len()), (Some(now_in_bolivia.date()), 0));

    let terminal = approved_terminal(&pool, "SIM0001").await;
    let just_now = NewPunch { local_time: now_in_bolivia, ..punch("17", "2026-12-28T08:33:10") };
    save(&pool, &terminal, &[just_now]).await;
    assert_eq!(of_today(&pool).await.unwrap().punches.len(), 1);
}

#[sqlx::test]
async fn earlier_punches_come_one_day_at_a_time_skipping_empty_days(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let punches = ["2026-12-24T08:00:00", "2026-12-25T08:00:00", "2026-12-25T12:00:00", "2026-12-28T00:00:00"];
    save(&pool, &terminal, &punches.map(|time| punch("17", time))).await;

    let friday = of_last_day_before(&pool, day("2026-12-28")).await.unwrap();
    assert_eq!((friday.day, friday.punches.len()), (Some(day("2026-12-25")), 2));
    let thursday = of_last_day_before(&pool, day("2026-12-25")).await.unwrap();
    assert_eq!((thursday.day, thursday.punches.len()), (Some(day("2026-12-24")), 1));
    let none = of_last_day_before(&pool, day("2026-12-24")).await.unwrap();
    assert_eq!((none.day, none.punches.len()), (None, 0));
}
