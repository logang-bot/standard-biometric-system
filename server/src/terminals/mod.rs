//! The terminals the company knows: which ones may add punches, what each one
//! is called, and whether it is connected.

mod change;
mod name;
mod store;
mod terminal;

pub use change::{ChangeError, approve, block};
pub use name::{InvalidName, TerminalName};
pub use store::{MOST_PENDING, list, record_contact};
pub use terminal::{Terminal, TerminalStatus};
