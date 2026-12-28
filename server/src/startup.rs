//! Starting and stopping the server.

use std::net::SocketAddr;
use std::time::Duration;

use axum::Router;
use tokio::net::TcpListener;
use tokio::sync::oneshot;
use tokio::task::JoinHandle;
use tokio::time::timeout;

use crate::api::{self, ApiState};
use crate::database::{Database, DatabaseConfig, MIGRATIONS, Timing};
use crate::events::{EventBus, KEPT_FOR_EACH_CLIENT};
use crate::settings::Settings;

const PING_EVERY: Duration = Duration::from_secs(20);
const LONGEST_STOP: Duration = Duration::from_secs(10);

#[derive(Debug, thiserror::Error)]
#[error("the API can't listen on {address}: {cause}")]
pub struct CannotListen {
    address: SocketAddr,
    cause: std::io::Error,
}

pub struct RunningServer {
    pub address: SocketAddr,
    database: Database,
    stop: oneshot::Sender<()>,
    serving: JoinHandle<std::io::Result<()>>,
}

impl RunningServer {
    /// Lets the requests in progress finish, for a limited time.
    pub async fn stop(self) {
        let _already_stopped = self.stop.send(());
        if timeout(LONGEST_STOP, self.serving).await.is_err() {
            tracing::warn!("some requests didn't finish in time");
        }
        self.database.close().await;
        tracing::info!("stopped");
    }
}

/// Opens the API first, so that it can say what happens with the database.
pub async fn start(settings: Settings) -> Result<RunningServer, CannotListen> {
    let address = settings.api.listen.socket_address();
    let listener = TcpListener::bind(address).await.map_err(|cause| CannotListen { address, cause })?;
    let events = EventBus::new(KEPT_FOR_EACH_CLIENT);
    let database = Database::connect(database_config(settings), events.clone());
    let api = api::router(api_state(database.clone(), events));
    Ok(serve(listener, api, database))
}

fn database_config(settings: Settings) -> DatabaseConfig {
    DatabaseConfig { url: settings.database.url, migrations: &MIGRATIONS, timing: Timing::default() }
}

fn api_state(database: Database, events: EventBus) -> ApiState {
    let allowed_origins = api::allowed_origins(cfg!(debug_assertions));
    ApiState { database, events, ping_every: PING_EVERY, allowed_origins }
}

/// Serves the API on a listener that is already open.
pub fn serve(listener: TcpListener, api: Router, database: Database) -> RunningServer {
    let address = listener.local_addr().expect("an open listener has an address");
    let (stop, stopped) = oneshot::channel::<()>();
    let serving = axum::serve(listener, api).with_graceful_shutdown(async {
        let _either_way = stopped.await;
    });
    tracing::info!(%address, version = crate::VERSION, "the API is listening");
    RunningServer { address, database, stop, serving: tokio::spawn(serving.into_future()) }
}
