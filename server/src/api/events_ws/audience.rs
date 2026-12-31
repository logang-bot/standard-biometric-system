use crate::events::Audience;
use crate::users::{Role, User};

/// The only place that decides which events a client gets. With a temporary
/// password a user can't see any data yet.
pub(super) fn may_see(audience: Audience, listening: Option<&User>) -> bool {
    match audience {
        Audience::Everyone => true,
        Audience::AnyUser => listening.is_some_and(|user| !user.password_is_temporary),
        Audience::Admins => listening.is_some_and(|user| !user.password_is_temporary && user.role == Role::Admin),
        Audience::User(id) => listening.is_some_and(|user| user.id == id),
    }
}
