use server::database::{DatabaseState, DatabaseStatus, MIGRATIONS};
use sqlx::migrate::Migrator;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::{Connection, PgConnection};

use crate::support::{connect, reaches};

const PEOPLE: (&str, &str) = ("0001_people.sql", "CREATE TABLE people (name text); INSERT INTO people VALUES ('Ana');");
const AGE: (&str, &str) = ("0002_age.sql", "ALTER TABLE people ADD age integer DEFAULT 30;");
const OLDER: (&str, &str) = ("0003_older.sql", "UPDATE people SET age = age + 1;");
const FAILS_HALFWAY: (&str, &str) = ("0003_half.sql", "CREATE TABLE half (id integer); SELECT 1 / 0;");

async fn migrator(files: &[(&str, &str)]) -> &'static Migrator {
    let folder = tempfile::tempdir().unwrap();
    for (name, sql) in files {
        std::fs::write(folder.path().join(name), sql).unwrap();
    }
    Box::leak(Box::new(Migrator::new(folder.path()).await.unwrap()))
}

/// Connects a server that has these migrations, and stops it at this state.
async fn upgrade(options: &PgConnectOptions, files: &[(&str, &str)], ends: DatabaseState) -> DatabaseStatus {
    let database = connect(options.clone(), migrator(files).await);
    reaches(&database, ends).await;
    assert_eq!(database.pool().is_some(), ends == DatabaseState::Connected);
    database.status()
}

async fn value<T>(options: &PgConnectOptions, sql: &'static str) -> T
where
    T: for<'r> sqlx::Decode<'r, sqlx::Postgres> + sqlx::Type<sqlx::Postgres> + Send + Unpin,
{
    let mut connection = PgConnection::connect_with(options).await.unwrap();
    sqlx::query_scalar(sql).fetch_one(&mut connection).await.unwrap()
}

async fn applied(options: &PgConnectOptions) -> Vec<i64> {
    value(options, "SELECT array_agg(version ORDER BY version) FROM _sqlx_migrations").await
}

#[sqlx::test(migrations = false)]
async fn an_empty_database_gets_every_migration(_: PgPoolOptions, options: PgConnectOptions) {
    let database = connect(options.clone(), &MIGRATIONS);
    reaches(&database, DatabaseState::Connected).await;
    let included: Vec<i64> = MIGRATIONS.iter().map(|migration| migration.version).collect();
    assert_eq!(applied(&options).await, included);
    assert_eq!(database.status(), DatabaseStatus::connected(*included.last().unwrap()));
}

#[sqlx::test(migrations = false)]
async fn an_up_to_date_database_does_not_change(_: PgPoolOptions, options: PgConnectOptions) {
    upgrade(&options, &[PEOPLE], DatabaseState::Connected).await;
    let when = "SELECT installed_on::text FROM _sqlx_migrations";
    let before: String = value(&options, when).await;
    upgrade(&options, &[PEOPLE], DatabaseState::Connected).await;
    assert_eq!(value::<String>(&options, when).await, before);
    assert_eq!(value::<i64>(&options, "SELECT count(*) FROM people").await, 1);
}

#[sqlx::test(migrations = false)]
async fn missing_migrations_are_applied_in_order_and_keep_the_data(_: PgPoolOptions, options: PgConnectOptions) {
    upgrade(&options, &[PEOPLE], DatabaseState::Connected).await;
    let status = upgrade(&options, &[PEOPLE, AGE, OLDER], DatabaseState::Connected).await;
    assert_eq!(status.schema_version, Some(3));
    assert_eq!(value::<i32>(&options, "SELECT age FROM people WHERE name = 'Ana'").await, 31);
}

#[sqlx::test(migrations = false)]
async fn a_failed_migration_is_undone_and_the_ones_before_it_stay(_: PgPoolOptions, options: PgConnectOptions) {
    upgrade(&options, &[PEOPLE], DatabaseState::Connected).await;
    let status = upgrade(&options, &[PEOPLE, AGE, FAILS_HALFWAY], DatabaseState::MigrationFailed).await;
    assert_eq!(status.schema_version, None);
    assert_eq!(applied(&options).await, [1, 2]);
    assert!(value::<bool>(&options, "SELECT to_regclass('half') IS NULL").await);
}

#[sqlx::test(migrations = false)]
async fn a_changed_migration_changes_nothing(_: PgPoolOptions, options: PgConnectOptions) {
    upgrade(&options, &[PEOPLE], DatabaseState::Connected).await;
    let changed = (PEOPLE.0, "CREATE TABLE people (surname text);");
    upgrade(&options, &[changed, AGE], DatabaseState::MigrationFailed).await;
    assert_eq!(applied(&options).await, [1]);
}

#[sqlx::test(migrations = false)]
async fn a_database_of_a_newer_server_is_not_changed(_: PgPoolOptions, options: PgConnectOptions) {
    upgrade(&options, &[PEOPLE, OLDER_WITHOUT_AGE], DatabaseState::Connected).await;
    upgrade(&options, &[PEOPLE, AGE], DatabaseState::TooNew).await;
    assert_eq!(applied(&options).await, [1, 3]);
    let columns = "SELECT count(*) FROM information_schema.columns WHERE table_name = 'people'";
    assert_eq!(value::<i64>(&options, columns).await, 1);
}

#[sqlx::test(migrations = false)]
async fn a_database_from_before_the_users_keeps_its_terminals_and_punches(_: PgPoolOptions, options: PgConnectOptions) {
    let before_users = [
        ("0001_baseline.sql", include_str!("../../migrations/0001_baseline.sql")),
        ("0002_terminals_and_punches.sql", include_str!("../../migrations/0002_terminals_and_punches.sql")),
    ];
    upgrade(&options, &before_users, DatabaseState::Connected).await;
    let mut connection = PgConnection::connect_with(&options).await.unwrap();
    let punch = "WITH terminal AS (INSERT INTO terminals (serial_number) VALUES ('SIM0001') RETURNING id)
        INSERT INTO punches (terminal_id, employee_number, local_time, instant)
        SELECT id, '17', '2026-12-28 08:33:10', now() FROM terminal";
    sqlx::query(punch).execute(&mut connection).await.unwrap();

    reaches(&connect(options.clone(), &MIGRATIONS), DatabaseState::Connected).await;
    assert_eq!(applied(&options).await, [1, 2, 3]);
    assert_eq!(value::<String>(&options, "SELECT serial_number FROM terminals").await, "SIM0001");
    assert_eq!(value::<String>(&options, "SELECT employee_number FROM punches").await, "17");
    assert_eq!(value::<i64>(&options, "SELECT count(*) FROM users").await, 0);
}

const OLDER_WITHOUT_AGE: (&str, &str) = ("0003_note.sql", "SELECT 1;");

#[sqlx::test(migrations = false)]
async fn two_servers_at_once_apply_each_migration_once(_: PgPoolOptions, options: PgConnectOptions) {
    let files = migrator(&[PEOPLE, AGE, OLDER]).await;
    let servers = [connect(options.clone(), files), connect(options.clone(), files)];
    for server in &servers {
        reaches(server, DatabaseState::Connected).await;
    }
    assert_eq!(applied(&options).await, [1, 2, 3]);
    assert_eq!(value::<i32>(&options, "SELECT age FROM people").await, 31);
}
