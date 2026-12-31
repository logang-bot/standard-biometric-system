//! Who is using the system, and the secrets that prove it. It doesn't know
//! about HTTP.

mod attempts;
mod hashing;
mod login;
mod own_password;
mod password;
mod recovery;
mod recovery_code;
mod secret_text;
pub mod session;
mod setup;

use std::time::Duration;

use sqlx::PgPool;

pub use attempts::{Attempt, Attempts, MustWait, Tried};
pub use hashing::Hashing;
pub use login::{LoginError, Opened};
pub use own_password::{PasswordChange, PasswordError};
pub use password::{ChosenPassword, InvalidPassword, Password};
pub use recovery::{Recovery, RecoveryError};
pub use recovery_code::RecoveryCode;
pub use session::{Session, SessionKey};
pub use setup::{FirstSetup, OpenedWithCode, SetupError, is_setup_needed};

/// How secrets are checked. There is one while the server runs, because it
/// remembers the wrong attempts.
#[derive(Default)]
pub struct Checks {
    pub hashing: Hashing,
    attempts: Attempts,
}

impl Checks {
    pub fn with_wait(wait: Duration) -> Self {
        Self { hashing: Hashing::default(), attempts: Attempts::with_wait(wait) }
    }
}

/// Finds out who someone is, and lets them in.
pub struct Access<'a> {
    pub pool: &'a PgPool,
    pub checks: &'a Checks,
}
