//! Starting and stopping the server.

use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use axum::Router;
use tokio::net::TcpListener;
use tokio::sync::watch;
use tokio::task::{AbortHandle, JoinHandle};
use tokio::time::timeout;

use crate::access::Checks;
use crate::api::{self, ApiState};
use crate::database::{Database, DatabaseConfig, MIGRATIONS, Timing};
use crate::events::{EventBus, KEPT_FOR_EACH_CLIENT};
use crate::receiver::{Limits, Receiver, ReceiverState};
use crate::settings::{DatabaseUrl, Settings};
use crate::terminals::Watcher;

const PING_EVERY: Duration = Duration::from_secs(20);
const LONGEST_STOP: Duration = Duration::from_secs(10);
const LOOK_FOR_SILENT_TERMINALS_EVERY: Duration = Duration::from_secs(15);

#[derive(Debug, thiserror::Error)]
#[error("{port} can't listen on {address}: {cause}")]
pub struct CannotListen {
    port: &'static str,
    address: SocketAddr,
    cause: std::io::Error,
}

pub struct RunningServer {
    pub address: SocketAddr,
    pub terminals_address: Option<SocketAddr>,
    database: Database,
    stop: watch::Sender<bool>,
    serving: Vec<JoinHandle<()>>,
    watching: Option<AbortHandle>,
}

impl RunningServer {
    /// Also answers terminals, on a listener that is already open.
    pub fn with_terminals(mut self, listener: TcpListener, receiver: Receiver) -> Self {
        let address = address_of(&listener);
        tracing::info!(%address, "the terminals' port is listening");
        self.terminals_address = Some(address);
        self.serving.push(tokio::spawn(receiver.serve(listener, asked_to_stop(&self.stop))));
        self
    }

    fn watching_terminals(mut self, events: EventBus) -> Self {
        let watcher = Watcher::new(self.database.clone(), events);
        let watching = tokio::spawn(watcher.look_every(LOOK_FOR_SILENT_TERMINALS_EVERY));
        self.watching = Some(watching.abort_handle());
        self
    }

    /// Lets the requests in progress finish, for a limited time.
    pub async fn stop(self) {
        self.stop.send_replace(true);
        self.watching.inspect(AbortHandle::abort);
        if timeout(LONGEST_STOP, every_one(self.serving)).await.is_err() {
            tracing::warn!("some requests didn't finish in time");
        }
        self.database.close().await;
        tracing::info!("stopped");
    }
}

async fn every_one(serving: Vec<JoinHandle<()>>) {
    for port in serving {
        let _either_way = port.await;
    }
}

/// Opens both ports first, so that one in use stops the start, and so that the
/// API can say what happens with the database.
pub async fn start(settings: Settings) -> Result<RunningServer, CannotListen> {
    let for_api = listen("the API", settings.api.listen.socket_address()).await?;
    let for_terminals = listen("the terminals' port", settings.terminals.listen.socket_address()).await?;
    let events = EventBus::new(KEPT_FOR_EACH_CLIENT);
    let database = Database::connect(database_config(settings.database.url), events.clone());
    let receiver = Receiver::new(receiver_state(database.clone(), events.clone()));
    let api = api::router(api_state(database.clone(), events.clone()));
    let server = serve(for_api, api, database).with_terminals(for_terminals, receiver);
    Ok(server.watching_terminals(events))
}

async fn listen(port: &'static str, address: SocketAddr) -> Result<TcpListener, CannotListen> {
    TcpListener::bind(address).await.map_err(|cause| CannotListen { port, address, cause })
}

fn database_config(url: DatabaseUrl) -> DatabaseConfig {
    DatabaseConfig { url, migrations: &MIGRATIONS, timing: Timing::default() }
}

fn receiver_state(database: Database, events: EventBus) -> ReceiverState {
    ReceiverState { database, events, limits: Limits::default() }
}

fn api_state(database: Database, events: EventBus) -> ApiState {
    let allowed_origins = api::allowed_origins(cfg!(debug_assertions));
    let checks = Arc::new(Checks::default());
    ApiState { database, events, checks, ping_every: PING_EVERY, allowed_origins }
}

/// Serves the API on a listener that is already open.
pub fn serve(listener: TcpListener, api: Router, database: Database) -> RunningServer {
    let address = address_of(&listener);
    let (stop, _) = watch::channel(false);
    let serving = axum::serve(listener, api).with_graceful_shutdown(asked_to_stop(&stop));
    tracing::info!(%address, version = crate::VERSION, "the API is listening");
    let serving = vec![tokio::spawn(async {
        let _never_fails = serving.await;
    })];
    RunningServer { address, terminals_address: None, database, stop, serving, watching: None }
}

fn address_of(listener: &TcpListener) -> SocketAddr {
    listener.local_addr().expect("an open listener has an address")
}

fn asked_to_stop(stop: &watch::Sender<bool>) -> impl Future<Output = ()> + use<> {
    let mut stop = stop.subscribe();
    async move {
        let _either_way = stop.wait_for(|stop| *stop).await;
    }
}
