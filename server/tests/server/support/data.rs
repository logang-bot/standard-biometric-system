use server::activity::Actor;
use server::punches::{NewPunch, Saved, Upload, save_upload};
use server::terminals::{Terminal, TerminalName, approve, record_contact};
use sqlx::PgPool;

use super::people::insert_admin;

pub async fn approved_terminal(pool: &PgPool, serial_number: &str) -> Terminal {
    let pending = record_contact(pool, serial_number).await.unwrap().unwrap();
    let name = TerminalName::parse(&format!("Terminal {serial_number}")).unwrap();
    let actor = Actor { pool, user_id: insert_admin(pool).await };
    approve(&actor, pending.id, &name).await.unwrap()
}

/// An entry with the fingerprint.
pub fn punch(employee_number: &str, local_time: &str) -> NewPunch {
    NewPunch {
        employee_number: employee_number.into(),
        local_time: local_time.parse().unwrap(),
        status: Some(0),
        method: Some(1),
    }
}

pub async fn save(pool: &PgPool, terminal: &Terminal, punches: &[NewPunch]) -> Saved {
    save_upload(pool, &Upload { terminal_id: terminal.id, punches, unreadable: &[] }).await.unwrap()
}
