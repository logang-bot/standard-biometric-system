use serde_json::json;
use server::activity::{Action, Actor, Entry, page_before};
use server::terminals::{TerminalName, TerminalStatus, approve, block, list, record_contact};
use server::users::Role;
use sqlx::PgPool;

use crate::support::people::{actor_in, change_user, insert_admin, insert_user};

const RECORD: &str = "INSERT INTO activity (user_id, action, subject) VALUES ($1, 'terminal_blocked', 'Entrada')";

#[sqlx::test]
async fn a_record_is_never_changed_or_deleted(pool: PgPool) {
    let admin = insert_admin(&pool).await;
    sqlx::query(RECORD).bind(admin).execute(&pool).await.unwrap();
    let attempts = [
        "UPDATE activity SET subject = 'Otra'",
        "DELETE FROM activity",
        "TRUNCATE activity",
        "TRUNCATE users CASCADE",
    ];
    for attempt in attempts {
        let refused = sqlx::query(attempt).execute(&pool).await.unwrap_err().to_string();
        assert!(refused.contains("never changed or deleted"), "{attempt}: {refused}");
    }
    let kept: Vec<String> = sqlx::query_scalar("SELECT subject FROM activity").fetch_all(&pool).await.unwrap();
    assert_eq!(kept, ["Entrada"]);
}

async fn block_some(actor: &Actor<'_>, times: i64) {
    let insert = "INSERT INTO activity (user_id, action, subject)
        SELECT $1, 'terminal_blocked', number::text FROM generate_series(1, $2) AS number";
    sqlx::query(insert).bind(actor.user_id).bind(times).execute(actor.pool).await.unwrap();
}

#[sqlx::test]
async fn it_is_read_50_at_a_time_without_repeating_or_missing_any(pool: PgPool) {
    let actor = actor_in(&pool).await;
    block_some(&actor, 120).await;
    let first = page_before(&pool, None).await.unwrap();
    assert_eq!((first.entries.len(), first.has_earlier), (50, true));
    assert_eq!(first.entries[0].subject.as_deref(), Some("120"));

    block_some(&actor, 1).await;
    let second = page_before(&pool, first.entries.last().map(|entry| entry.id)).await.unwrap();
    let third = page_before(&pool, second.entries.last().map(|entry| entry.id)).await.unwrap();
    assert_eq!((second.has_earlier, third.has_earlier, third.entries.len()), (true, false, 20));
    let all = [first, second, third].into_iter().flat_map(|page| page.entries);
    let numbers: Vec<i64> = all.map(|entry| entry.subject.unwrap().parse().unwrap()).collect();
    assert_eq!(numbers, (1..=120).rev().collect::<Vec<_>>());
}

#[sqlx::test]
async fn it_has_the_name_that_a_person_has_now_and_the_one_a_terminal_had(pool: PgPool) {
    let id = record_contact(&pool, "SIM0001").await.unwrap().unwrap().id;
    let ana = Actor { pool: &pool, user_id: insert_user(&pool, "ana.roja", Role::Admin).await };
    let name = |text| TerminalName::parse(text).unwrap();
    approve(&ana, id, &name("Entrada")).await.unwrap();
    block(&ana, id).await.unwrap();
    approve(&ana, id, &name("Puerta norte")).await.unwrap();
    let corrected = "UPDATE users SET name = 'Ana Rojas', username = 'ana.rojas', active = false WHERE username = $1";
    change_user(&pool, "ana.roja", corrected).await;

    let history = page_before(&pool, None).await.unwrap().entries;
    let blocked = &history[1];
    assert_eq!((blocked.user_name.as_str(), blocked.username.as_str()), ("Ana Rojas", "ana.rojas"));
    assert_eq!((blocked.action, blocked.subject.as_deref()), (Action::TerminalBlocked, Some("Entrada")));
}

#[sqlx::test]
async fn approving_and_blocking_have_the_values_before_and_after(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let id = record_contact(&pool, "SIM0001").await.unwrap().unwrap().id;
    approve(&actor, id, &TerminalName::parse("Entrada principal").unwrap()).await.unwrap();
    block(&actor, id).await.unwrap();
    let history = page_before(&pool, None).await.unwrap().entries;
    let values = |entry: &Entry| json!([entry.action, entry.before, entry.after]);
    let approved = json!({ "status": "approved", "name": "Entrada principal" });
    assert_eq!(values(&history[1]), json!(["terminal_approved", { "status": "pending", "name": null }, approved]));
    assert_eq!(values(&history[0]), json!(["terminal_blocked", { "status": "approved" }, { "status": "blocked" }]));
}

#[sqlx::test]
async fn a_terminal_stays_as_it_was_if_its_record_cannot_be_saved(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let id = record_contact(&pool, "SIM0001").await.unwrap().unwrap().id;
    sqlx::query("ALTER TABLE activity ADD CHECK (action <> 'terminal_approved')").execute(&pool).await.unwrap();
    assert!(approve(&actor, id, &TerminalName::parse("Entrada").unwrap()).await.is_err());
    let terminal = &list(&pool).await.unwrap()[0];
    assert_eq!((terminal.status, terminal.name.as_deref()), (TerminalStatus::Pending, None));
}
