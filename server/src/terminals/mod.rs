//! The terminals the company knows: which ones may add punches, what each one
//! is called, and whether it is connected.

mod change;
mod store;
mod terminal;
mod watcher;

use serde_json::json;

use crate::events::{EventBus, TERMINAL_CHANGED};
use crate::name::Name;

pub use change::{ChangeError, approve, block};
pub use store::{MOST_PENDING, list, record_contact};
pub use terminal::{Terminal, TerminalStatus};
pub use watcher::Watcher;

pub type TerminalName = Name<60>;

/// Tells every client how a terminal is now.
pub fn announce(events: &EventBus, terminal: &Terminal) {
    events.publish(TERMINAL_CHANGED, json!(terminal));
}
