use std::time::Duration;

use chrono::Utc;
use serde_json::{Value, json};

use crate::access::{Session, SessionKey, session};
use crate::api::{ApiError, ApiState};
use crate::events::{SESSION_CHANGED, SESSION_ENDED, SESSION_STARTED};
use crate::users::User;

/// The database has to agree that the time is over.
const MARGIN: Duration = Duration::from_millis(100);

/// What a client has to be told about its own session.
pub(super) type Notice = (&'static str, Value);

/// Who is behind a client. It keeps the key, to read the session again each
/// time that it can have changed.
#[derive(Default)]
pub(super) struct Listener {
    key: Option<SessionKey>,
    session: Option<Session>,
}

impl Listener {
    pub(super) fn user(&self) -> Option<&User> {
        self.session.as_ref().map(|session| &session.user)
    }

    pub(super) fn time_left(&self) -> Option<Duration> {
        let expires_at = self.session.as_ref()?.expires_at;
        Some((expires_at - Utc::now()).to_std().unwrap_or_default() + MARGIN)
    }

    pub(super) async fn start(&mut self, state: &ApiState, key: SessionKey) -> Option<Notice> {
        self.key = Some(key);
        self.session = None;
        self.retry(state).await
    }

    /// A session that couldn't be read, because the database was stopped,
    /// starts as soon as it can.
    pub(super) async fn retry(&mut self, state: &ApiState) -> Option<Notice> {
        if self.session.is_some() {
            return None;
        }
        self.session = self.read(state).await?;
        Some(self.session.as_ref().map_or_else(|| self.ended(), |session| (SESSION_STARTED, json!(session.user))))
    }

    /// Until it can be read, the client gets nothing that needs a session.
    pub(super) async fn look_again(&mut self, state: &ApiState) -> Option<Notice> {
        let before = self.session.take()?;
        self.session = self.read(state).await?;
        match &self.session {
            None => Some(self.ended()),
            Some(now) => (now.user != before.user).then(|| (SESSION_CHANGED, json!(now.user))),
        }
    }

    fn ended(&self) -> Notice {
        (SESSION_ENDED, json!({}))
    }

    /// Nothing if there is no key or it can't be known, and an empty session
    /// if it isn't open.
    async fn read(&mut self, state: &ApiState) -> Option<Option<Session>> {
        let found = find(state, self.key.as_ref()?).await.ok()?;
        self.key.take_if(|_| found.is_none());
        Some(found)
    }
}

async fn find(state: &ApiState, key: &SessionKey) -> Result<Option<Session>, ApiError> {
    Ok(session::find(state.pool()?, key).await?)
}
