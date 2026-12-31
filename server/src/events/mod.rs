//! The live events that the server sends to every connected client.

mod envelope;

use std::sync::{Arc, Mutex, MutexGuard};

use serde_json::Value;
use tokio::sync::broadcast;

pub use envelope::Event;

pub const HELLO: &str = "hello";
pub const RESYNC: &str = "resync";
pub const DATABASE_CHANGED: &str = "database.changed";
pub const PUNCHES_ADDED: &str = "punches.added";
pub const TERMINAL_CHANGED: &str = "terminal.changed";

/// Events kept for a client that is slow to read them.
pub const KEPT_FOR_EACH_CLIENT: usize = 256;

pub type Subscription = broadcast::Receiver<Arc<Event>>;

/// Publishes events to every subscriber. Its clones share the same channel.
#[derive(Clone)]
pub struct EventBus {
    channel: broadcast::Sender<Arc<Event>>,
    last_seq: Arc<Mutex<u64>>,
}

impl EventBus {
    pub fn new(kept_for_each_client: usize) -> Self {
        let (channel, _) = broadcast::channel(kept_for_each_client);
        Self { channel, last_seq: Arc::default() }
    }

    /// Sends while holding the lock, so that the order of `seq` is the order
    /// of delivery.
    pub fn publish(&self, kind: &'static str, data: Value) {
        let mut seq = self.lock_seq();
        *seq += 1;
        let _nobody_listening = self.channel.send(Arc::new(Event { seq: *seq, kind, data }));
    }

    /// The events from now on, and the `seq` of the last one before them.
    pub fn subscribe(&self) -> (u64, Subscription) {
        let seq = self.lock_seq();
        (*seq, self.channel.subscribe())
    }

    fn lock_seq(&self) -> MutexGuard<'_, u64> {
        self.last_seq.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}
