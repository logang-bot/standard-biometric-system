use std::net::SocketAddr;

use sqlx::postgres::PgConnectOptions;
use tokio::io::copy_bidirectional;
use tokio::net::{TcpListener, TcpStream};
use tokio::task::{JoinHandle, JoinSet};

/// Stands between the server and PostgreSQL, so that a test can cut the
/// connection without stopping the PostgreSQL that other tests use.
pub struct Relay {
    address: SocketAddr,
    target: String,
    running: Option<JoinHandle<()>>,
}

impl Relay {
    pub async fn to(options: &PgConnectOptions) -> Self {
        let target = format!("{}:{}", options.get_host(), options.get_port());
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let running = Some(tokio::spawn(pass_on(listener, target.clone())));
        Self { address, target, running }
    }

    pub fn options(&self, options: &PgConnectOptions) -> PgConnectOptions {
        options.clone().host("127.0.0.1").port(self.address.port())
    }

    pub async fn cut(&mut self) {
        if let Some(running) = self.running.take() {
            running.abort();
            let _cancelled = running.await;
        }
    }

    pub async fn restore(&mut self) {
        let listener = TcpListener::bind(self.address).await.unwrap();
        self.running = Some(tokio::spawn(pass_on(listener, self.target.clone())));
    }
}

async fn pass_on(listener: TcpListener, target: String) {
    let mut connections = JoinSet::new();
    while let Ok((mut from_server, _)) = listener.accept().await {
        let target = target.clone();
        connections.spawn(async move {
            let mut to_database = TcpStream::connect(target).await.unwrap();
            let _closed = copy_bidirectional(&mut from_server, &mut to_database).await;
        });
    }
}
