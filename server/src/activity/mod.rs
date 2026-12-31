//! Who changed what, and when. A record is saved together with its change, and
//! the database refuses to alter it.

mod entry;
mod store;

pub use entry::{Action, Actor, Change, Entry, Record};
pub use store::{Page, page_before, record};
