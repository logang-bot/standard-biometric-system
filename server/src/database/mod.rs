//! The connection to PostgreSQL. The rest of the server only sees its status
//! and, while it is connected, its pool.

mod connector;
mod migrations;
mod problem;
mod status;
mod timing;

use std::sync::Arc;

use sqlx::PgPool;
use sqlx::migrate::Migrator;
use sqlx::postgres::PgPoolOptions;
use tokio::sync::{Notify, watch};
use tokio::task::AbortHandle;

use crate::events::EventBus;
use crate::settings::DatabaseUrl;
use connector::{Connector, Link};

pub use problem::is_lost_connection;
pub use status::{DatabaseState, DatabaseStatus};
pub use timing::Timing;

/// The migrations included in this server.
pub static MIGRATIONS: Migrator = sqlx::migrate!();

const MOST_CONNECTIONS: u32 = 10;

/// How to reach the database and what to bring it up to.
pub struct DatabaseConfig {
    pub url: DatabaseUrl,
    pub migrations: &'static Migrator,
    pub timing: Timing,
}

/// Its clones share the same connection, which ends with the last of them.
#[derive(Clone)]
pub struct Database {
    pool: PgPool,
    status: watch::Receiver<DatabaseStatus>,
    check_now: Arc<Notify>,
    connector: Arc<ConnectorTask>,
}

struct ConnectorTask(AbortHandle);

impl Drop for ConnectorTask {
    fn drop(&mut self) {
        self.0.abort();
    }
}

impl Database {
    /// Starts connecting in the background, and returns at once.
    pub fn connect(config: DatabaseConfig, events: EventBus) -> Self {
        let pool = PgPoolOptions::new()
            .max_connections(MOST_CONNECTIONS)
            .acquire_timeout(config.timing.answer_within)
            .connect_lazy_with(config.url.options().clone());
        let (reporter, status) = watch::channel(DatabaseStatus::connecting());
        let check_now = Arc::new(Notify::new());
        let link = Link { status: reporter, check_now: check_now.clone() };
        let connector = tokio::spawn(Connector::new(config, events, link).run());
        Self { pool, status, check_now, connector: Arc::new(ConnectorTask(connector.abort_handle())) }
    }

    pub fn status(&self) -> DatabaseStatus {
        self.status.borrow().clone()
    }

    /// The pool, only while the database is connected and up to date.
    pub fn pool(&self) -> Option<&PgPool> {
        (self.status().state == DatabaseState::Connected).then_some(&self.pool)
    }

    /// Finds out if the connection was lost, without waiting for the next check.
    pub fn check_now(&self) {
        self.check_now.notify_one();
    }

    pub async fn close(&self) {
        self.connector.0.abort();
        self.pool.close().await;
    }
}
