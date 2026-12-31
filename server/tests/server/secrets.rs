use std::collections::HashSet;
use std::time::{Duration, Instant};

use server::access::{Hashing, Password, RecoveryCode};

const LONGEST_HASHING: Duration = Duration::from_millis(200);

fn password(text: &str) -> Password {
    serde_json::from_value(text.into()).unwrap()
}

fn is_accepted(text: &str) -> bool {
    password(text).chosen().is_ok()
}

#[test]
fn a_chosen_password_has_8_to_128_characters_of_any_kind() {
    assert!(!is_accepted(&"a".repeat(7)));
    assert!(is_accepted(&"a".repeat(8)));
    assert!(is_accepted(&"ñ".repeat(128)));
    assert!(!is_accepted(&"a".repeat(129)));
    assert!(is_accepted("        "));
}

#[test]
fn a_password_is_kept_as_it_was_written() {
    let written = " café con leche ";
    assert_eq!(password(written).as_str(), written);
    assert_eq!(password(written).chosen().unwrap().as_str(), written);
}

#[test]
fn secrets_are_not_in_debug_output_or_in_the_error_of_a_wrong_type() {
    assert!(!format!("{:?} {:?}", password("86428642"), password("86428642").chosen()).contains("8642"));
    let code = RecoveryCode::create();
    assert!(!format!("{code:?}").contains(code.as_str()));
    for wrong in ["86428642", "[86428642]", r#"{ "a": 86428642 }"#, "true"] {
        let password = serde_json::from_str::<Password>(wrong).unwrap_err().to_string();
        let code = serde_json::from_str::<RecoveryCode>(wrong).unwrap_err().to_string();
        assert!(!password.contains("8642") && !code.contains("8642"), "{password} {code}");
    }
}

#[test]
fn codes_are_different_and_easy_to_copy() {
    let codes: HashSet<String> = (0..1000).map(|_| RecoveryCode::create().as_str().to_owned()).collect();
    assert_eq!(codes.len(), 1000);
    for code in &codes {
        assert!(code.len() == 12 && !code.contains(['0', 'O', '1', 'I', 'L', 'U', 'V']), "{code}");
    }
}

#[test]
fn a_code_is_shown_in_groups_and_read_however_it_is_written() {
    let read = |text: &str| serde_json::from_value::<RecoveryCode>(text.into()).unwrap();
    let code = read("K7QF-9XHM-2RTW");
    assert_eq!(code.grouped(), "K7QF-9XHM-2RTW");
    for written in ["k7qf-9xhm-2rtw", "K7QF9XHM2RTW", " k7qf 9xhm2rtw "] {
        assert_eq!(read(written).as_str(), code.as_str(), "{written:?}");
    }
}

#[tokio::test]
async fn the_same_password_gives_two_hashes_that_both_match() {
    let hashing = Hashing::default();
    let (one, other) = (hashing.hash("correcta").await, hashing.hash("correcta").await);
    assert!(one.starts_with("$argon2id$") && one != other, "{one} {other}");
    assert!(hashing.matches("correcta", &one).await && hashing.matches("correcta", &other).await);
    assert!(!hashing.matches("incorrecta", &one).await);
}

#[tokio::test]
async fn a_damaged_hash_matches_nothing() {
    for damaged in ["", "correcta", "$argon2id$v=19$m=19456,t=2,p=1$"] {
        assert!(!Hashing::default().matches("correcta", damaged).await, "{damaged}");
    }
}

#[tokio::test]
async fn hashing_is_fast_enough_for_the_tests() {
    let hashing = Hashing::default();
    let mut times = Vec::new();
    for _ in 0..5 {
        let start = Instant::now();
        hashing.hash("correcta").await;
        times.push(start.elapsed());
    }
    assert!(times.iter().min().unwrap() < &LONGEST_HASHING, "{times:?}");
}
