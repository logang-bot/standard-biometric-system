use server::access::{Access, Checks, FirstSetup, LoginError, PasswordError, Recovery, RecoveryCode, RecoveryError};
use server::access::{OpenedWithCode, session};
use server::activity::{Action, page_before};
use server::installation::CompanyName;
use server::users::{PersonName, Role, Username};
use sqlx::PgPool;

use crate::support::people::{DEACTIVATE, PASSWORD, change_user, insert_user, password};

const NEW: &str = "otra clave de prueba";

/// The setup, whose admin is ana.
async fn set_up(access: &Access<'_>) -> OpenedWithCode {
    let setup = FirstSetup {
        company: CompanyName::parse("Comercial Illimani").unwrap(),
        name: PersonName::parse("Ana Rojas").unwrap(),
        username: Username::parse("ana").unwrap(),
        password: password(PASSWORD).chosen().unwrap(),
    };
    access.set_up(setup).await.unwrap()
}

fn written(code: &str) -> RecoveryCode {
    serde_json::from_value(code.into()).unwrap()
}

fn recovery(code: &RecoveryCode, username: &str) -> Recovery {
    Recovery {
        code: written(&code.grouped().to_lowercase()),
        username: username.into(),
        password: password(NEW).chosen().unwrap(),
    }
}

#[sqlx::test]
async fn it_gives_a_new_password_once(pool: PgPool) {
    let access = Access { pool: &pool, checks: &Checks::default() };
    let before = set_up(&access).await;
    let recovered = access.recover(&recovery(&before.recovery_code, " ANA ")).await.unwrap();
    assert!(session::find(&pool, &before.opened.key).await.unwrap().is_none());
    assert!(session::find(&pool, &recovered.opened.key).await.unwrap().is_some());
    assert!(access.log_in("ana", &password(NEW)).await.is_ok());
    let earlier = access.log_in("ana", &password(PASSWORD)).await;
    assert!(matches!(earlier, Err(LoginError::WrongCredentials)));
    assert_eq!(page_before(&pool, None).await.unwrap().entries[0].action, Action::PasswordRecovered);

    let again = access.recover(&recovery(&before.recovery_code, "ana")).await;
    assert!(matches!(again, Err(RecoveryError::WrongCode)), "{again:?}");
    assert!(access.recover(&recovery(&recovered.recovery_code, "ana")).await.is_ok());
}

#[sqlx::test]
async fn it_is_only_for_active_admins_and_the_code_still_works(pool: PgPool) {
    let access = Access { pool: &pool, checks: &Checks::default() };
    let code = set_up(&access).await.recovery_code;
    insert_user(&pool, "luis", Role::Hr).await;
    insert_user(&pool, "marta", Role::Admin).await;
    change_user(&pool, "marta", DEACTIVATE).await;
    for username in ["luis", "marta", "nobody", "not a username"] {
        let refused = access.recover(&recovery(&code, username)).await;
        assert!(matches!(refused, Err(RecoveryError::NotAnAdmin)), "{username}: {refused:?}");
    }
    assert!(access.log_in("luis", &password(PASSWORD)).await.is_ok());
    assert!(access.recover(&recovery(&code, "ana")).await.is_ok());
}

#[sqlx::test]
async fn a_wrong_code_has_the_same_answer_for_any_username(pool: PgPool) {
    let access = Access { pool: &pool, checks: &Checks::default() };
    let wrong = RecoveryCode::create();
    assert!(matches!(access.recover(&recovery(&wrong, "ana")).await, Err(RecoveryError::WrongCode)));
    set_up(&access).await;
    for username in ["ana", "nobody", "not a username"] {
        assert!(matches!(access.recover(&recovery(&wrong, username)).await, Err(RecoveryError::WrongCode)));
    }
    assert!(matches!(access.recover(&recovery(&wrong, "ana")).await, Err(RecoveryError::MustWait(_))));
    assert!(access.log_in("ana", &password(PASSWORD)).await.is_ok());
}

#[sqlx::test]
async fn two_who_use_it_at_once_are_one(pool: PgPool) {
    let access = Access { pool: &pool, checks: &Checks::default() };
    let code = set_up(&access).await.recovery_code;
    let (one, other) = (recovery(&code, "ana"), recovery(&code, "ana"));
    let (one, other) = tokio::join!(access.recover(&one), access.recover(&other));
    let refused = if one.is_ok() { other } else { one };
    assert!(matches!(refused, Err(RecoveryError::WrongCode)), "{refused:?}");
}

#[sqlx::test]
async fn another_code_replaces_the_earlier_one(pool: PgPool) {
    let access = Access { pool: &pool, checks: &Checks::default() };
    let before = set_up(&access).await;
    let ana = &before.opened.user;
    let wrong = access.create_another_code(ana, &password("incorrecta")).await;
    assert!(matches!(wrong, Err(PasswordError::WrongPassword)));
    assert_eq!(page_before(&pool, None).await.unwrap().entries.len(), 1);

    let new = access.create_another_code(ana, &password(PASSWORD)).await.unwrap();
    let earlier = access.recover(&recovery(&before.recovery_code, "ana")).await;
    assert!(matches!(earlier, Err(RecoveryError::WrongCode)));
    assert!(access.recover(&recovery(&new, "ana")).await.is_ok());
    let created = &page_before(&pool, None).await.unwrap().entries[1];
    assert_eq!((created.action, &created.subject, &created.after), (Action::RecoveryCodeCreated, &None, &None));
}
