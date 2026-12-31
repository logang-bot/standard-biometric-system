//! Attendance server. It is the only part of the system that touches the
//! database, and it knows nothing about the desktop application.

pub mod api;
pub mod database;
pub mod events;
pub mod logging;
pub mod punches;
pub mod receiver;
pub mod settings;
pub mod startup;
pub mod terminals;

/// Reported by the health endpoint and in every `hello`.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
