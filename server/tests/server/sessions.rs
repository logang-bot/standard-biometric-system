use server::access::{SessionKey, session};
use server::users::Role;
use sqlx::PgPool;

use crate::support::people::{DEACTIVATE, change_user, log_in, session_of};

async fn is_open(pool: &PgPool, key: &SessionKey) -> bool {
    session::find(pool, key).await.unwrap().is_some()
}

async fn expires_in(pool: &PgPool, time: &str) {
    let change = "UPDATE sessions SET expires_at = now() + $1::interval";
    sqlx::query(change).bind(time.to_owned()).execute(pool).await.unwrap();
}

#[sqlx::test]
async fn only_a_key_that_was_given_opens(pool: PgPool) {
    let key = session_of(&pool, "ana", Role::Hr).await;
    assert_eq!(key.as_str().len(), 64);
    assert!(is_open(&pool, &key).await);
    for invented in ["", "ana", &"0".repeat(64)] {
        assert!(!is_open(&pool, &SessionKey::from(invented)).await, "{invented}");
    }
    assert!(!format!("{key:?}").contains(key.as_str()));
}

#[sqlx::test]
async fn ending_one_leaves_the_other_of_the_same_user(pool: PgPool) {
    let (one, other) = (session_of(&pool, "ana", Role::Hr).await, log_in(&pool, "ana").await.key);
    let id = session::find(&pool, &one).await.unwrap().unwrap().id;
    session::end(&pool, id).await.unwrap();
    assert!(!is_open(&pool, &one).await);
    assert!(is_open(&pool, &other).await);
}

#[sqlx::test]
async fn it_lasts_12_hours(pool: PgPool) {
    let key = session_of(&pool, "ana", Role::Hr).await;
    let lasts = "SELECT expires_at - opened_at = interval '12 hours' FROM sessions";
    assert!(sqlx::query_scalar::<_, bool>(lasts).fetch_one(&pool).await.unwrap());
    expires_in(&pool, "1 minute").await;
    assert!(is_open(&pool, &key).await);
    expires_in(&pool, "-1 second").await;
    assert!(!is_open(&pool, &key).await);
}

#[sqlx::test]
async fn it_is_not_of_a_deactivated_user(pool: PgPool) {
    let key = session_of(&pool, "ana", Role::Hr).await;
    change_user(&pool, "ana", DEACTIVATE).await;
    assert!(!is_open(&pool, &key).await);
}

#[sqlx::test]
async fn the_table_does_not_have_the_key(pool: PgPool) {
    let key = session_of(&pool, "ana", Role::Hr).await;
    let kept: String = sqlx::query_scalar("SELECT sessions::text FROM sessions").fetch_one(&pool).await.unwrap();
    assert!(!kept.contains(key.as_str()), "{kept}");
}
