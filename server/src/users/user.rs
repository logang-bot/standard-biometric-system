use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "snake_case")]
#[sqlx(type_name = "text", rename_all = "snake_case")]
pub enum Role {
    Admin,
    Hr,
    ReadOnly,
}

impl Role {
    pub const ALL: [Self; 3] = [Self::Admin, Self::Hr, Self::ReadOnly];
}

/// A user as the API and the events give it. It never has the hash of the
/// password.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: i64,
    pub username: String,
    pub name: String,
    pub role: Role,
    pub active: bool,
    pub password_is_temporary: bool,
}

/// Completes a statement with the columns of a `User`, and then with whatever
/// goes after them.
macro_rules! with_user_columns {
    ($before:literal, $after:literal) => {
        concat!($before, " users.id, username, users.name, role, active, password_is_temporary ", $after)
    };
}

pub(crate) use with_user_columns;
