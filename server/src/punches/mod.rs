//! The record of when each person clocked in and out, exactly as the terminal
//! reported it. A punch is saved once, and never changed or deleted.

mod codes;
mod punch;
mod store;

pub use codes::{Kind, Method};
pub use punch::{DayOfPunches, NewPunch, Punch};
pub use store::{Saved, Upload, of_day, of_last_day_before, of_today, save_upload};

/// The time zone of every terminal. A punch arrives without one.
pub const TIME_ZONE: &str = "America/La_Paz";
