use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;

use server::access::{Attempts, MustWait, Tried};
use tokio::task::JoinSet;

const SHORT_WAIT: Duration = Duration::from_millis(80);
const LONG_WAIT: Duration = Duration::from_secs(60);

async fn tries(attempts: &Attempts, tried: Tried, is_right: bool) -> Result<bool, MustWait> {
    attempts.start(tried).await?.ends(is_right)
}

async fn wrong(attempts: &Attempts, username: &str, times: usize) {
    for time in 1..=times {
        assert_eq!(tries(attempts, Tried::username(username), false).await, Ok(false), "attempt {time}");
    }
}

#[tokio::test]
async fn the_fifth_wrong_one_has_to_wait_and_the_right_one_meanwhile_too() {
    let attempts = Attempts::with_wait(LONG_WAIT);
    wrong(&attempts, "ana", 4).await;
    assert_eq!(tries(&attempts, Tried::username("ana"), false).await, Err(MustWait));
    assert_eq!(tries(&attempts, Tried::username("ana"), true).await, Err(MustWait));
}

#[tokio::test]
async fn after_the_wait_it_starts_over() {
    let attempts = Attempts::with_wait(SHORT_WAIT);
    wrong(&attempts, "ana", 4).await;
    assert_eq!(tries(&attempts, Tried::username("ana"), false).await, Err(MustWait));
    tokio::time::sleep(SHORT_WAIT).await;
    wrong(&attempts, "ana", 4).await;
    assert_eq!(tries(&attempts, Tried::username("ana"), true).await, Ok(true));
}

#[tokio::test]
async fn only_wrong_ones_in_a_row_count() {
    let attempts = Attempts::with_wait(LONG_WAIT);
    wrong(&attempts, "ana", 4).await;
    assert_eq!(tries(&attempts, Tried::username("ana"), true).await, Ok(true));
    wrong(&attempts, "ana", 4).await;
}

#[tokio::test]
async fn each_username_and_the_code_have_their_own_count() {
    let attempts = Attempts::with_wait(LONG_WAIT);
    wrong(&attempts, "ana", 4).await;
    assert_eq!(tries(&attempts, Tried::username(" ANA "), false).await, Err(MustWait));
    assert_eq!(tries(&attempts, Tried::username("luis"), true).await, Ok(true));
    assert_eq!(tries(&attempts, Tried::RecoveryCode, true).await, Ok(true));
}

#[tokio::test]
async fn one_that_did_not_end_does_not_count() {
    let attempts = Attempts::with_wait(LONG_WAIT);
    wrong(&attempts, "ana", 4).await;
    drop(attempts.start(Tried::username("ana")).await.unwrap());
    assert_eq!(tries(&attempts, Tried::username("ana"), true).await, Ok(true));
}

#[tokio::test(flavor = "multi_thread")]
async fn no_more_than_5_of_20_at_once_are_checked() {
    let attempts = Arc::new(Attempts::with_wait(LONG_WAIT));
    let checked = Arc::new(AtomicU32::new(0));
    let mut all = JoinSet::new();
    for _ in 0..20 {
        let (attempts, checked) = (attempts.clone(), checked.clone());
        all.spawn(async move {
            let Ok(attempt) = attempts.start(Tried::username("ana")).await else { return };
            checked.fetch_add(1, Ordering::Relaxed);
            tokio::time::sleep(Duration::from_millis(5)).await;
            let _wrong = attempt.ends(false);
        });
    }
    all.join_all().await;
    assert_eq!(checked.load(Ordering::Relaxed), 5);
}

#[tokio::test]
async fn only_the_last_1000_are_remembered() {
    let attempts = Attempts::with_wait(LONG_WAIT);
    wrong(&attempts, "oldest", 4).await;
    for number in 0..998 {
        wrong(&attempts, &format!("invented{number}"), 1).await;
    }
    wrong(&attempts, "newest", 4).await;
    assert_eq!(attempts.remembered().await, 1000);
    wrong(&attempts, "one-more", 1).await;
    assert_eq!(attempts.remembered().await, 1000);
    wrong(&attempts, "oldest", 1).await;
    assert_eq!(tries(&attempts, Tried::username("newest"), false).await, Err(MustWait));
}
