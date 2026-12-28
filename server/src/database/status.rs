use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum DatabaseState {
    Connecting,
    Connected,
    Unavailable,
    TooNew,
    MigrationFailed,
}

/// What the health endpoint and the events say about the database.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseStatus {
    pub state: DatabaseState,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub schema_version: Option<i64>,
}

impl DatabaseStatus {
    pub fn connecting() -> Self {
        Self::without_version(DatabaseState::Connecting)
    }

    pub fn connected(schema_version: i64) -> Self {
        Self { state: DatabaseState::Connected, schema_version: Some(schema_version) }
    }

    pub fn without_version(state: DatabaseState) -> Self {
        Self { state, schema_version: None }
    }
}
