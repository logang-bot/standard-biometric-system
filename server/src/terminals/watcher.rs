use std::collections::HashSet;
use std::time::Duration;

use super::{Terminal, TerminalStatus, announce, list};
use crate::database::Database;
use crate::events::EventBus;

/// Announces the terminals that stop being connected. Nothing arrives when one
/// goes silent, so somebody has to look from time to time.
pub struct Watcher {
    database: Database,
    events: EventBus,
    connected: HashSet<i64>,
}

impl Watcher {
    pub fn new(database: Database, events: EventBus) -> Self {
        Self { database, events, connected: HashSet::new() }
    }

    pub async fn look_every(mut self, wait: Duration) {
        loop {
            tokio::time::sleep(wait).await;
            self.look().await;
        }
    }

    /// Compares with the last time it looked. Without a database it skips the
    /// turn, and remembers what it knew.
    pub async fn look(&mut self) {
        let Some(pool) = self.database.pool() else { return };
        if let Ok(terminals) = list(pool).await {
            terminals
                .iter()
                .filter(|terminal| self.went_silent(terminal))
                .for_each(|terminal| announce(&self.events, terminal));
            self.connected =
                terminals.iter().filter(|terminal| terminal.connected).map(|terminal| terminal.id).collect();
        }
    }

    fn went_silent(&self, terminal: &Terminal) -> bool {
        terminal.status == TerminalStatus::Approved && !terminal.connected && self.connected.contains(&terminal.id)
    }
}
