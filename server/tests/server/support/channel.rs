use std::time::Duration;

use axum::http::HeaderValue;
use futures_util::StreamExt;
use serde_json::Value;
use server::api::{ApiState, router};
use server::startup::{RunningServer, serve};
use tokio::net::{TcpListener, TcpStream};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::{Error, Message};
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

/// Long enough for an answer to arrive, if there was one.
const A_WHILE: Duration = Duration::from_millis(200);

pub type Client = WebSocketStream<MaybeTlsStream<TcpStream>>;

pub async fn open(state: &ApiState) -> RunningServer {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    serve(listener, router(state.clone()), state.database.clone())
}

pub async fn client_from(server: &RunningServer, origin: &'static str) -> Result<Client, Error> {
    let mut request = format!("ws://{}/api/events", server.address).into_client_request().unwrap();
    request.headers_mut().insert("origin", HeaderValue::from_static(origin));
    connect_async(request).await.map(|(client, _)| client)
}

pub async fn client(server: &RunningServer) -> Client {
    client_from(server, "tauri://localhost").await.unwrap()
}

/// A client that already got its `hello`.
pub async fn greeted_client(server: &RunningServer) -> Client {
    let mut client = client(server).await;
    assert_eq!(next_event(&mut client).await["type"], "hello");
    client
}

pub async fn next(client: &mut Client) -> Message {
    let waiting = tokio::time::timeout(Duration::from_secs(5), client.next());
    waiting.await.expect("no message arrived").unwrap().unwrap()
}

pub async fn next_event(client: &mut Client) -> Value {
    serde_json::from_str(next(client).await.to_text().unwrap()).unwrap()
}

pub async fn says_nothing(client: &mut Client) {
    let said = tokio::time::timeout(A_WHILE, client.next()).await;
    assert!(said.is_err(), "{said:?}");
}
