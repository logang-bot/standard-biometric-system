use server::access::{Access, Checks, PasswordChange, PasswordError, Session, session};
use server::activity::{Action, page_before};
use server::users::Role;
use sqlx::PgPool;

use crate::support::people::{MAKE_TEMPORARY, PASSWORD, change_user, insert_user, log_in, password, session_of};

const NEW: &str = "otra clave de prueba";

fn change(current: Option<&str>, new: &str) -> PasswordChange {
    PasswordChange { current: current.map(password), new: password(new) }
}

async fn session_in(pool: &PgPool, username: &str) -> Session {
    session::find(pool, &log_in(pool, username).await.key).await.unwrap().unwrap()
}

#[sqlx::test]
async fn it_ends_the_other_sessions_and_only_the_new_one_works(pool: PgPool) {
    let other = session_of(&pool, "ana", Role::Hr).await;
    let used = log_in(&pool, "ana").await.key;
    let access = Access { pool: &pool, checks: &Checks::default() };
    let open = session::find(&pool, &used).await.unwrap().unwrap();
    access.change_own_password(&open, change(Some(PASSWORD), NEW)).await.unwrap();

    assert!(session::find(&pool, &used).await.unwrap().is_some());
    assert!(session::find(&pool, &other).await.unwrap().is_none());
    assert!(access.log_in("ana", &password(NEW)).await.is_ok());
    assert!(access.log_in("ana", &password(PASSWORD)).await.is_err());
    let history = page_before(&pool, None).await.unwrap().entries;
    assert_eq!((history.len(), history[0].action, &history[0].after), (1, Action::PasswordChanged, &None));
}

#[sqlx::test]
async fn each_reason_to_refuse_it_changes_nothing(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    let open = session_in(&pool, "ana").await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    let refused = async |current, new| access.change_own_password(&open, change(current, new)).await.unwrap_err();
    assert!(matches!(refused(Some("incorrecta"), NEW).await, PasswordError::WrongPassword));
    assert!(matches!(refused(None, NEW).await, PasswordError::CurrentPasswordMissing));
    assert!(matches!(refused(Some(PASSWORD), PASSWORD).await, PasswordError::SamePassword));
    assert!(matches!(refused(Some(PASSWORD), "corta").await, PasswordError::InvalidPassword(_)));
    assert!(access.log_in("ana", &password(PASSWORD)).await.is_ok());
    assert!(page_before(&pool, None).await.unwrap().entries.is_empty());
}

#[sqlx::test]
async fn a_temporary_one_is_not_asked_again_and_cannot_be_kept(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    change_user(&pool, "ana", MAKE_TEMPORARY).await;
    let open = session_in(&pool, "ana").await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    let same = access.change_own_password(&open, change(None, PASSWORD)).await;
    assert!(matches!(same, Err(PasswordError::SamePassword)), "{same:?}");
    assert!(!access.change_own_password(&open, change(None, NEW)).await.unwrap().password_is_temporary);
    assert!(!session_of_user(&access).await.user.password_is_temporary);
}

async fn session_of_user(access: &Access<'_>) -> Session {
    let key = access.log_in("ana", &password(NEW)).await.unwrap().key;
    session::find(access.pool, &key).await.unwrap().unwrap()
}

#[sqlx::test]
async fn wrong_ones_count_for_the_login_too(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    let open = session_in(&pool, "ana").await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    for _ in 1..5 {
        let wrong = access.change_own_password(&open, change(Some("incorrecta"), NEW)).await;
        assert!(matches!(wrong, Err(PasswordError::WrongPassword)));
    }
    let fifth = access.change_own_password(&open, change(Some("incorrecta"), NEW)).await;
    assert!(matches!(fifth, Err(PasswordError::MustWait(_))));
    assert!(access.log_in("ana", &password(PASSWORD)).await.is_err());
}

#[sqlx::test]
async fn an_admin_who_changes_it_first_wins(pool: PgPool) {
    insert_user(&pool, "ana", Role::Hr).await;
    let open = session_in(&pool, "ana").await;
    let access = Access { pool: &pool, checks: &Checks::default() };
    let mut admin = pool.begin().await.unwrap();
    let given = "UPDATE users SET password_hash = 'of a temporary one', password_is_temporary = true";
    sqlx::query(given).execute(&mut *admin).await.unwrap();
    let admin_ends = async {
        tokio::time::sleep(std::time::Duration::from_millis(400)).await;
        admin.commit().await.unwrap();
    };
    let (own, ()) = tokio::join!(access.change_own_password(&open, change(Some(PASSWORD), NEW)), admin_ends);
    assert!(matches!(own, Err(PasswordError::WrongPassword)), "{own:?}");
    let kept: String = sqlx::query_scalar("SELECT password_hash FROM users").fetch_one(&pool).await.unwrap();
    assert_eq!(kept, "of a temporary one");
}
