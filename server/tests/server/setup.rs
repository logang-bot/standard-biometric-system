use server::access::{Access, Checks, FirstSetup, OpenedWithCode, SetupError, is_setup_needed, session};
use server::activity::{Action, page_before};
use server::installation::{CompanyName, company_name};
use server::users::{PersonName, Role, UserError, Username, list};
use sqlx::PgPool;

use crate::support::data::{approved_terminal, punch, save};
use crate::support::people::{DEACTIVATE, PASSWORD, change_user, insert_user, password};

fn setup(username: &str) -> FirstSetup {
    FirstSetup {
        company: CompanyName::parse("Comercial Illimani").unwrap(),
        name: PersonName::parse("Ana Rojas").unwrap(),
        username: Username::parse(username).unwrap(),
        password: password(PASSWORD).chosen().unwrap(),
    }
}

async fn set_up(pool: &PgPool, username: &str) -> Result<OpenedWithCode, SetupError> {
    Access { pool, checks: &Checks::default() }.set_up(setup(username)).await
}

async fn count(pool: &PgPool, sql: &'static str) -> i64 {
    sqlx::query_scalar(sql).fetch_one(pool).await.unwrap()
}

#[sqlx::test]
async fn there_is_only_one_installation(pool: PgPool) {
    let insert = "INSERT INTO installation (company_name, recovery_code_hash) VALUES ('Illimani', 'hash')";
    sqlx::query(insert).execute(&pool).await.unwrap();
    assert!(sqlx::query(insert).execute(&pool).await.is_err());
    let another = "INSERT INTO installation (only_row, company_name, recovery_code_hash)
        VALUES (false, 'Otra', 'hash')";
    assert!(sqlx::query(another).execute(&pool).await.is_err());
}

#[sqlx::test]
async fn it_saves_everything_and_opens_a_session(pool: PgPool) {
    assert!(is_setup_needed(&pool).await.unwrap());
    let done = set_up(&pool, "ana.rojas").await.unwrap();
    assert!(!is_setup_needed(&pool).await.unwrap());
    assert_eq!(company_name(&pool).await.unwrap(), "Comercial Illimani");
    let ana = &done.opened.user;
    assert_eq!((ana.role, ana.active, ana.password_is_temporary), (Role::Admin, true, false));
    assert_eq!(&session::find(&pool, &done.opened.key).await.unwrap().unwrap().user, ana);
    let history = page_before(&pool, None).await.unwrap().entries;
    assert_eq!((history.len(), history[0].action, history[0].username.as_str()), (1, Action::SetupDone, "ana.rojas"));
}

#[sqlx::test]
async fn it_is_refused_once_there_is_an_admin(pool: PgPool) {
    set_up(&pool, "ana").await.unwrap();
    assert!(matches!(set_up(&pool, "intruder").await, Err(SetupError::AlreadyDone)));
    assert_eq!(list(&pool).await.unwrap().len(), 1);
}

#[sqlx::test]
async fn two_at_once_create_one_admin(pool: PgPool) {
    let (one, other) = tokio::join!(set_up(&pool, "ana"), set_up(&pool, "luis"));
    let refused = if one.is_ok() { other } else { one };
    assert!(matches!(refused, Err(SetupError::AlreadyDone)), "{refused:?}");
    assert_eq!(list(&pool).await.unwrap().len(), 1);
}

#[sqlx::test]
async fn a_failure_in_the_middle_saves_nothing(pool: PgPool) {
    sqlx::query("ALTER TABLE activity ADD CHECK (action <> 'setup_done')").execute(&pool).await.unwrap();
    assert!(set_up(&pool, "ana").await.is_err());
    assert_eq!(count(&pool, "SELECT count(*) FROM installation").await, 0);
    assert_eq!(count(&pool, "SELECT count(*) FROM users").await, 0);
}

#[sqlx::test]
async fn it_is_needed_again_when_no_active_admin_is_left(pool: PgPool) {
    set_up(&pool, "ana").await.unwrap();
    insert_user(&pool, "luis", Role::Hr).await;
    change_user(&pool, "ana", DEACTIVATE).await;
    assert!(is_setup_needed(&pool).await.unwrap());

    let taken = set_up(&pool, "luis").await;
    assert!(matches!(taken, Err(SetupError::User(UserError::UsernameTaken))), "{taken:?}");
    set_up(&pool, "marta").await.unwrap();
    assert_eq!(list(&pool).await.unwrap().len(), 3);
    assert_eq!(page_before(&pool, None).await.unwrap().entries.len(), 2);
}

#[sqlx::test]
async fn terminals_and_punches_from_before_are_kept(pool: PgPool) {
    let terminal = approved_terminal(&pool, "SIM0001").await;
    save(&pool, &terminal, &[punch("17", "2026-12-28T08:33:10")]).await;
    change_user(&pool, "admin", DEACTIVATE).await;
    set_up(&pool, "ana").await.unwrap();
    assert_eq!(count(&pool, "SELECT count(*) FROM punches").await, 1);
    assert_eq!(count(&pool, "SELECT count(*) FROM terminals WHERE status = 'approved'").await, 1);
}
