//! The background task that keeps the database connected.

use std::sync::Arc;
use std::time::Duration;

use serde_json::json;
use sqlx::{Connection, PgConnection};
use tokio::sync::{Notify, watch};
use tokio::time::{sleep, timeout};

use super::problem::Problem;
use super::{DatabaseConfig, DatabaseStatus, migrations};
use crate::events::{DATABASE_CHANGED, EventBus};

/// How the connector and the rest of the server talk to each other.
pub(super) struct Link {
    pub(super) status: watch::Sender<DatabaseStatus>,
    pub(super) check_now: Arc<Notify>,
}

pub(super) struct Connector {
    config: DatabaseConfig,
    events: EventBus,
    link: Link,
    last_problem: Option<Problem>,
    failures: u32,
}

impl Connector {
    pub(super) fn new(config: DatabaseConfig, events: EventBus, link: Link) -> Self {
        Self { config, events, link, last_problem: None, failures: 0 }
    }

    pub(super) async fn run(mut self) {
        while self.connect_until_a_problem().await {
            sleep(self.next_wait()).await;
        }
    }

    /// Returns whether trying again can help.
    async fn connect_until_a_problem(&mut self) -> bool {
        let problem = match self.connect().await {
            Ok((connection, schema_version)) => {
                self.report_connected(schema_version);
                self.watch(connection).await
            }
            Err(problem) => problem,
        };
        self.report_problem(problem)
    }

    async fn connect(&self) -> Result<(PgConnection, i64), Problem> {
        let connecting = PgConnection::connect_with(self.config.url.options());
        let mut connection = timeout(self.config.timing.answer_within, connecting).await??;
        let schema_version = migrations::apply(self.config.migrations, &mut connection).await?;
        Ok((connection, schema_version))
    }

    fn report_connected(&mut self, schema_version: i64) {
        tracing::info!(database = %self.config.url, schema_version, "connected to the database");
        self.last_problem = None;
        self.failures = 0;
        self.change_status(DatabaseStatus::connected(schema_version));
    }

    async fn watch(&self, mut connection: PgConnection) -> Problem {
        loop {
            let _checked_early = timeout(self.config.timing.check_every, self.link.check_now.notified()).await;
            if let Err(problem) = self.check(&mut connection).await {
                return problem;
            }
        }
    }

    async fn check(&self, connection: &mut PgConnection) -> Result<(), Problem> {
        Ok(timeout(self.config.timing.answer_within, connection.ping()).await??)
    }

    /// Logs a problem once, not on every attempt.
    fn report_problem(&mut self, problem: Problem) -> bool {
        let (state, can_be_retried) = (problem.state(), problem.can_be_retried());
        if self.last_problem.as_ref() != Some(&problem) {
            tracing::error!(database = %self.config.url, "{problem}");
        }
        self.last_problem = Some(problem);
        self.change_status(DatabaseStatus::without_version(state));
        can_be_retried
    }

    fn change_status(&self, new: DatabaseStatus) {
        let changed = self.link.status.send_if_modified(|current| {
            let changed = *current != new;
            current.clone_from(&new);
            changed
        });
        if changed {
            self.events.publish(DATABASE_CHANGED, json!(new));
        }
    }

    fn next_wait(&mut self) -> Duration {
        let wait = self.config.timing.wait_after(self.failures);
        self.failures += 1;
        wait
    }
}
