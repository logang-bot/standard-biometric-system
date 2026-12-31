//! Serves the terminals' port. `axum::serve` has no limit of time for the
//! headers, and any device on the network can reach this port.

use std::io;
use std::pin::{Pin, pin};
use std::time::Duration;

use hyper::server::conn::http1;
use hyper_util::rt::{TokioIo, TokioTimer};
use hyper_util::server::graceful::{GracefulShutdown, Watcher};
use hyper_util::service::TowerToHyperService;
use tokio::net::{TcpListener, TcpStream};

use super::Receiver;

const WAIT_AFTER_A_FAILURE: Duration = Duration::from_secs(1);

pub(super) async fn serve(listener: TcpListener, receiver: Receiver, stop: impl Future<Output = ()>) {
    let connections = GracefulShutdown::new();
    let mut stop = pin!(stop);
    while let Some(accepted) = accept_unless(&listener, stop.as_mut()).await {
        match accepted {
            Ok(stream) => drop(tokio::spawn(receiver.answer(stream, connections.watcher()))),
            Err(error) => wait_after(&error).await,
        }
    }
    drop(listener);
    connections.shutdown().await;
}

async fn accept_unless(
    listener: &TcpListener,
    stop: Pin<&mut impl Future<Output = ()>>,
) -> Option<io::Result<TcpStream>> {
    tokio::select! {
        accepted = listener.accept() => Some(accepted.map(|(stream, _)| stream)),
        () = stop => None,
    }
}

/// For example, when the system has too many open files.
async fn wait_after(error: &io::Error) {
    tracing::warn!(%error, "a terminal could not connect");
    tokio::time::sleep(WAIT_AFTER_A_FAILURE).await;
}

impl Receiver {
    fn answer(&self, stream: TcpStream, watcher: Watcher) -> impl Future<Output = ()> + use<> {
        let mut http = http1::Builder::new();
        http.timer(TokioTimer::new()).header_read_timeout(self.message_time);
        let service = TowerToHyperService::new(self.router.clone());
        let connection = watcher.watch(http.serve_connection(TokioIo::new(stream), service));
        async move {
            let _cut_or_finished = connection.await;
        }
    }
}
