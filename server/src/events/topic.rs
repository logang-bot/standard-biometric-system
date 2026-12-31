use super::Event;

/// Who may know that something happened.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Audience {
    /// Even before the login.
    Everyone,
    AnyUser,
    Admins,
    User(i64),
}

/// What an event is about. Each one carries its audience, so that nothing is
/// published without deciding who may see it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Topic {
    pub(super) kind: &'static str,
    pub(super) audience: Audience,
}

impl Topic {
    pub const fn new(kind: &'static str, audience: Audience) -> Self {
        Self { kind, audience }
    }

    /// A user or their sessions changed, and their clients have to look at
    /// their own again. It is never sent as it is.
    pub const fn session_of(user_id: i64) -> Self {
        Self::new(SESSION_TO_CHECK, Audience::User(user_id))
    }

    pub fn is_of(self, event: &Event) -> bool {
        event.kind == self.kind
    }
}

pub const SESSION_TO_CHECK: &str = "session.to_check";

pub const DATABASE_CHANGED: Topic = Topic::new("database.changed", Audience::Everyone);
pub const PUNCHES_ADDED: Topic = Topic::new("punches.added", Audience::AnyUser);
pub const TERMINAL_CHANGED: Topic = Topic::new("terminal.changed", Audience::AnyUser);
pub const USERS_CHANGED: Topic = Topic::new("users.changed", Audience::Admins);
