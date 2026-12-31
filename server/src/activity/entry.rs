use chrono::{DateTime, Utc};
use serde::Serialize;
use serde_json::{Map, Value};
use sqlx::PgPool;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, sqlx::Type)]
#[serde(rename_all = "snake_case")]
#[sqlx(type_name = "text", rename_all = "snake_case")]
pub enum Action {
    SetupDone,
    UserCreated,
    UserEdited,
    UserDeactivated,
    UserReactivated,
    TemporaryPasswordGiven,
    PasswordChanged,
    PasswordRecovered,
    RecoveryCodeCreated,
    TerminalApproved,
    TerminalBlocked,
    CompanyRenamed,
}

impl Action {
    pub const ALL: [Self; 12] = [
        Self::SetupDone,
        Self::UserCreated,
        Self::UserEdited,
        Self::UserDeactivated,
        Self::UserReactivated,
        Self::TemporaryPasswordGiven,
        Self::PasswordChanged,
        Self::PasswordRecovered,
        Self::RecoveryCodeCreated,
        Self::TerminalApproved,
        Self::TerminalBlocked,
        Self::CompanyRenamed,
    ];
}

/// Who is changing something, and where it is saved.
pub struct Actor<'a> {
    pub pool: &'a PgPool,
    pub user_id: i64,
}

/// The values of what changed. A password or a code has none.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Change {
    pub(super) before: Option<Value>,
    pub(super) after: Option<Value>,
}

impl Change {
    /// Something that didn't exist before.
    pub fn to(after: Value) -> Self {
        Self { before: None, after: Some(after) }
    }

    /// Only the fields that are different.
    pub fn between(before: &Value, after: &Value) -> Self {
        Self { before: Some(without_equals(before, after)), after: Some(without_equals(after, before)) }
    }
}

fn without_equals(values: &Value, others: &Value) -> Value {
    let fields = values.as_object().into_iter().flatten();
    let different = fields.filter(|(field, value)| others.get(field) != Some(value));
    Value::Object(different.map(|(field, value)| (field.clone(), value.clone())).collect::<Map<_, _>>())
}

/// A change that is about to be saved.
pub struct Record<'a> {
    pub action: Action,
    /// The name that what changed has now.
    pub subject: Option<&'a str>,
    pub change: Change,
}

/// A saved change, with the name that whoever made it has today.
#[derive(Debug, PartialEq, Eq, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub id: i64,
    pub happened_at: DateTime<Utc>,
    pub user_name: String,
    pub username: String,
    pub action: Action,
    pub subject: Option<String>,
    pub before: Option<Value>,
    pub after: Option<Value>,
}
