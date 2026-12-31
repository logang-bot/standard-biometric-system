use std::time::{Duration, Instant};

use server::access::{Access, Checks, LoginError, session};
use server::users::Role;
use sqlx::PgPool;

use crate::support::people::{DEACTIVATE, PASSWORD, change_user, insert_user, password};

const LONGER_THAN_A_CHECK: Duration = Duration::from_millis(400);

async fn error_of(access: &Access<'_>, username: &str, written: &str) -> LoginError {
    access.log_in(username, &password(written)).await.unwrap_err()
}

#[sqlx::test]
async fn the_right_password_opens_a_session(pool: PgPool) {
    let id = insert_user(&pool, "ana.rojas", Role::Hr).await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    for written in ["ana.rojas", " Ana.Rojas "] {
        let opened = access.log_in(written, &password(PASSWORD)).await.unwrap();
        assert_eq!(opened.user.id, id);
        assert_eq!(session::find(&pool, &opened.key).await.unwrap().unwrap().user, opened.user);
    }
}

#[sqlx::test]
async fn nobody_can_tell_what_is_wrong(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    insert_user(&pool, "luis", Role::Hr).await;
    change_user(&pool, "luis", DEACTIVATE).await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    let cases = [("ana", "incorrecta"), ("luis", PASSWORD), ("nobody", PASSWORD), ("not a username", PASSWORD)];
    for (username, written) in cases {
        let error = error_of(&access, username, written).await;
        assert!(matches!(error, LoginError::WrongCredentials), "{username}: {error:?}");
    }
    let open: i64 = sqlx::query_scalar("SELECT count(*) FROM sessions").fetch_one(&pool).await.unwrap();
    assert_eq!(open, 0);
}

#[sqlx::test]
async fn a_hash_is_checked_even_if_nobody_has_the_username(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    insert_user(&pool, "luis", Role::Hr).await;
    change_user(&pool, "luis", DEACTIVATE).await;
    let [known, others @ ..] = fastest_refusals(&pool, ["ana", "luis", "nobody", "not a username"]).await;
    assert!(others.iter().all(|time| *time > known / 3), "{others:?}, and with a known one {known:?}");
}

/// In turns, so that a busy PC makes all of them slower and not only one.
async fn fastest_refusals<const N: usize>(pool: &PgPool, usernames: [&str; N]) -> [Duration; N] {
    let mut fastest = [Duration::MAX; N];
    for _ in 0..5 {
        for (username, fastest) in usernames.iter().zip(&mut fastest) {
            let access = Access { pool, checks: &Checks::default() };
            let start = Instant::now();
            error_of(&access, username, "incorrecta").await;
            *fastest = start.elapsed().min(*fastest);
        }
    }
    fastest
}

#[sqlx::test]
async fn after_5_wrong_ones_the_right_one_has_to_wait(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    insert_user(&pool, "luis", Role::Hr).await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    for username in ["ana", "nobody"] {
        for _ in 1..5 {
            assert!(matches!(error_of(&access, username, "incorrecta").await, LoginError::WrongCredentials));
        }
        assert!(matches!(error_of(&access, username, "incorrecta").await, LoginError::MustWait(_)));
        assert!(matches!(error_of(&access, username, PASSWORD).await, LoginError::MustWait(_)));
    }
    assert!(access.log_in("luis", &password(PASSWORD)).await.is_ok());
}

#[sqlx::test]
async fn a_user_who_changes_during_the_login_does_not_get_in(pool: PgPool) {
    let new_password = "UPDATE users SET password_hash = 'of a temporary one' WHERE username = $1";
    for (username, change) in [("ana", DEACTIVATE), ("luis", new_password)] {
        insert_user(&pool, username, Role::Hr).await;
        let mut transaction = pool.begin().await.unwrap();
        sqlx::query(change).bind(username).execute(&mut *transaction).await.unwrap();
        let access = Access { pool: &pool, checks: &Checks::default() };
        let written = password(PASSWORD);
        let change_ends = async {
            tokio::time::sleep(LONGER_THAN_A_CHECK).await;
            transaction.commit().await.unwrap();
        };
        let (login, ()) = tokio::join!(access.log_in(username, &written), change_ends);
        assert!(matches!(login, Err(LoginError::WrongCredentials)), "{change}: {login:?}");
    }
}
