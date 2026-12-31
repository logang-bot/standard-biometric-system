use server::terminals::{ChangeError, MOST_PENDING, Terminal, TerminalName, TerminalStatus};
use server::terminals::{approve, block, list, record_contact};
use sqlx::PgPool;

use crate::support::people::actor_in;

fn name(text: &str) -> TerminalName {
    TerminalName::parse(text).unwrap()
}

async fn contact(pool: &PgPool, serial_number: &str) -> Terminal {
    record_contact(pool, serial_number).await.unwrap().expect("there was no room for it")
}

async fn approved(pool: &PgPool, serial_number: &str, called: &str) -> Terminal {
    let id = contact(pool, serial_number).await.id;
    approve(&actor_in(pool).await, id, &name(called)).await.unwrap()
}

async fn last_contact_was(pool: &PgPool, ago: &str) {
    let change = "UPDATE terminals SET last_contact_at = now() - $1::interval";
    sqlx::query(change).bind(ago.to_owned()).execute(pool).await.unwrap();
}

async fn fill_with_pending(pool: &PgPool) -> Vec<Terminal> {
    let mut pending = Vec::new();
    for number in 0..MOST_PENDING {
        pending.push(contact(pool, &format!("SIM{number:04}")).await);
    }
    pending
}

#[sqlx::test]
async fn the_first_contact_adds_a_pending_terminal(pool: PgPool) {
    let new = contact(&pool, "CQZ7224560183").await;
    assert_eq!((new.status, new.name.as_deref(), new.connected), (TerminalStatus::Pending, None, false));
    assert_eq!(list(&pool).await.unwrap(), [new]);
}

#[sqlx::test]
async fn another_contact_only_changes_when_it_was(pool: PgPool) {
    let first = contact(&pool, "SIM0001").await;
    last_contact_was(&pool, "1 hour").await;
    let second = contact(&pool, "SIM0001").await;
    assert!(second.last_contact_at >= first.last_contact_at);
    assert_eq!(second.first_contact_at, first.first_contact_at);
    assert_eq!(list(&pool).await.unwrap(), [second]);
}

#[sqlx::test]
async fn a_blocked_terminal_also_keeps_its_last_contact(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let id = contact(&pool, "SIM0001").await.id;
    let blocked = block(&actor, id).await.unwrap();
    last_contact_was(&pool, "1 hour").await;
    let again = contact(&pool, "SIM0001").await;
    assert_eq!(again.status, TerminalStatus::Blocked);
    assert!(again.last_contact_at >= blocked.last_contact_at);
}

#[sqlx::test]
async fn there_is_a_limit_of_pending_terminals(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let pending = fill_with_pending(&pool).await;
    assert_eq!(record_contact(&pool, "ONE-TOO-MANY").await.unwrap(), None);
    assert_eq!(list(&pool).await.unwrap().len(), pending.len());
    contact(&pool, "SIM0000").await;

    block(&actor, pending[0].id).await.unwrap();
    assert_eq!(contact(&pool, "ONE-TOO-MANY").await.status, TerminalStatus::Pending);
}

#[sqlx::test]
async fn first_contacts_at_once_respect_the_limit_and_add_each_terminal_once(pool: PgPool) {
    for number in 1..MOST_PENDING {
        contact(&pool, &format!("SIM{number:04}")).await;
    }
    let (one, same, other) = tokio::join!(
        record_contact(&pool, "NEW-A"),
        record_contact(&pool, "NEW-A"),
        record_contact(&pool, "NEW-B"),
    );
    let added: Vec<_> = [one, same, other].into_iter().filter_map(Result::unwrap).map(|new| new.id).collect();
    assert!(!added.is_empty() && added.iter().all(|id| *id == added[0]), "{added:?}");
    assert_eq!(list(&pool).await.unwrap().len(), MOST_PENDING as usize);
}

#[sqlx::test]
async fn pending_and_blocked_terminals_can_be_approved(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let id = contact(&pool, "SIM0001").await.id;
    let first = approve(&actor, id, &name("  Entrada principal ")).await.unwrap();
    assert_eq!((first.status, first.name.as_deref()), (TerminalStatus::Approved, Some("Entrada principal")));
    let blocked = block(&actor, id).await.unwrap();
    assert_eq!((blocked.status, blocked.name.as_deref()), (TerminalStatus::Blocked, Some("Entrada principal")));
    let again = approve(&actor, id, &name("Puerta trasera")).await.unwrap();
    assert_eq!((again.status, again.name.as_deref()), (TerminalStatus::Approved, Some("Puerta trasera")));
}

#[sqlx::test]
async fn a_change_that_someone_else_already_made_is_refused(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let terminal = approved(&pool, "SIM0001", "Entrada").await;
    let late = approve(&actor, terminal.id, &name("Otra")).await;
    assert!(matches!(late, Err(ChangeError::StatusChanged)), "{late:?}");
    assert_eq!(list(&pool).await.unwrap()[0].name.as_deref(), Some("Entrada"));

    block(&actor, terminal.id).await.unwrap();
    let late = block(&actor, terminal.id).await;
    assert!(matches!(late, Err(ChangeError::StatusChanged)), "{late:?}");
    let unknown = block(&actor, 999).await;
    assert!(matches!(unknown, Err(ChangeError::NotFound)), "{unknown:?}");
}

#[test]
fn a_name_has_1_to_60_characters() {
    assert!(TerminalName::parse(&"ñ".repeat(60)).is_ok());
    assert!(TerminalName::parse(&format!("  {}  ", "a".repeat(60))).is_ok());
    for invalid in ["", "   ", "\t\n", "a\0b", &"ñ".repeat(61)] {
        assert!(TerminalName::parse(invalid).is_err(), "{invalid:?} was accepted");
    }
}

#[sqlx::test]
async fn two_approved_terminals_cannot_share_a_name(pool: PgPool) {
    let actor = actor_in(&pool).await;
    approved(&pool, "SIM0001", "Almacén").await;
    let other = contact(&pool, "SIM0002").await;
    for same in ["Almacén", "ALMACÉN", " almacén "] {
        let taken = approve(&actor, other.id, &name(same)).await;
        assert!(matches!(taken, Err(ChangeError::NameTaken)), "{same}: {taken:?}");
    }
    assert_eq!(contact(&pool, "SIM0002").await.status, TerminalStatus::Pending);
}

#[sqlx::test]
async fn a_replacement_can_have_the_name_of_a_blocked_terminal(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let old = approved(&pool, "SIM0001", "Entrada principal").await;
    block(&actor, old.id).await.unwrap();
    approved(&pool, "SIM0002", "Entrada principal").await;
    let taken = approve(&actor, old.id, &name("Entrada principal")).await;
    assert!(matches!(taken, Err(ChangeError::NameTaken)), "{taken:?}");
}

#[sqlx::test]
async fn an_approved_terminal_is_connected_for_5_minutes(pool: PgPool) {
    assert!(approved(&pool, "SIM0001", "Entrada").await.connected);
    for (ago, connected) in [("4 minutes 50 seconds", true), ("5 minutes 1 second", false), ("1 hour", false)] {
        last_contact_was(&pool, ago).await;
        assert_eq!(list(&pool).await.unwrap()[0].connected, connected, "{ago}");
    }
    assert!(contact(&pool, "SIM0001").await.connected);
}

#[sqlx::test]
async fn pending_terminals_come_first_with_the_newest_on_top(pool: PgPool) {
    let actor = actor_in(&pool).await;
    let blocked = contact(&pool, "BLOCKED").await;
    block(&actor, blocked.id).await.unwrap();
    approved(&pool, "BACK", "Puerta trasera").await;
    approved(&pool, "FRONT", "Entrada principal").await;
    contact(&pool, "OLDER").await;
    contact(&pool, "NEWER").await;
    let order: Vec<_> = list(&pool).await.unwrap().into_iter().map(|terminal| terminal.serial_number).collect();
    assert_eq!(order, ["NEWER", "OLDER", "FRONT", "BACK", "BLOCKED"]);
}
