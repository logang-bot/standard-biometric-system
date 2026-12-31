//! The people who can log in. They are not the employees, who only clock in on
//! a terminal.

mod change;
mod error;
mod passwords;
mod store;
mod user;
mod username;

use serde_json::json;

use crate::events::{EventBus, Topic, USERS_CHANGED};
use crate::name::Name;

pub use change::{Changed, NewUser, UserChanges, change, create, give_temporary_password};
pub use error::UserError;
pub use store::{has_active_admin, list};
pub use user::{Role, User};
pub use username::{InvalidUsername, Username};

pub(crate) use change::{insert, lock};
pub(crate) use passwords::{recover_password, replace_password};
pub(crate) use store::{Credentials, credentials, find, password_hash};
pub(crate) use user::with_user_columns;

pub type PersonName = Name<60>;

/// Tells the admins that the list changed, and this user's own windows to look
/// at their session again.
pub fn announce(events: &EventBus, user: &User) {
    events.publish(USERS_CHANGED, json!({}));
    notify(events, user.id);
}

/// Only for the windows of one user.
pub fn notify(events: &EventBus, user_id: i64) {
    events.publish(Topic::session_of(user_id), json!({}));
}
