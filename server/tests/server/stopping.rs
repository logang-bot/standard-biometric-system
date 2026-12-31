use std::path::Path;
use std::process::{Output, Stdio};
use std::time::Duration;

use axum::Router;
use axum::routing::get;
use server::api::router_with;
use server::settings::Settings;
use server::startup::{RunningServer, serve, start};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::process::Command;

use crate::support::{api_state, unreachable_database};

const URL: &str = "postgres://ana:s3cr3t-word@127.0.0.1:1/attendance";
const FREE: &str = "127.0.0.1:0";

/// Settings with one address for the API and another one for the terminals.
fn write_settings(folder: &Path, [api, terminals]: [&str; 2]) -> std::path::PathBuf {
    let file = folder.join("server.toml");
    let addresses = format!("api.listen = \"{api}\"\nterminals.listen = \"{terminals}\"\n");
    let text = format!("database.url = \"{URL}\"\n{addresses}logs.folder = \"logs\"\n");
    std::fs::write(&file, text).unwrap();
    file
}

fn program(config: &Path) -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_attendance-server"));
    command.arg("--config").arg(config).env_remove("RUST_LOG").kill_on_drop(true);
    command.stdout(Stdio::piped()).stderr(Stdio::piped());
    command
}

fn text_of(output: &Output) -> String {
    String::from_utf8_lossy(&[&output.stdout[..], &output.stderr[..]].concat()).into_owned()
}

#[tokio::test]
async fn a_request_in_progress_is_answered_before_stopping() {
    let server = slow_server().await;
    let address = server.address;
    let mut request = TcpStream::connect(address).await.unwrap();
    request.write_all(b"GET /api/slow HTTP/1.1\r\nhost: localhost\r\nconnection: close\r\n\r\n").await.unwrap();
    tokio::time::sleep(Duration::from_millis(100)).await;
    server.stop().await;

    let mut answer = String::new();
    request.read_to_string(&mut answer).await.unwrap();
    assert!(answer.starts_with("HTTP/1.1 200") && answer.ends_with("finished"), "{answer}");
    assert!(TcpStream::connect(address).await.is_err(), "it still accepts connections");
}

/// Takes 300 ms to answer `/api/slow`.
async fn slow_server() -> RunningServer {
    let slow = get(|| async {
        tokio::time::sleep(Duration::from_millis(300)).await;
        "finished"
    });
    let database = unreachable_database();
    let api = router_with(Router::new().route("/api/slow", slow), api_state(database.clone()));
    serve(TcpListener::bind("127.0.0.1:0").await.unwrap(), api, database)
}

#[tokio::test]
async fn a_port_in_use_is_explained() {
    let other = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let used = other.local_addr().unwrap().to_string();
    let api = error_with([&used, FREE]).await;
    assert!(api.contains("the API can't listen on") && api.contains(&used), "{api}");
    let terminals = error_with([FREE, &used]).await;
    assert!(terminals.contains("the terminals' port can't listen on") && terminals.contains(&used), "{terminals}");
}

async fn error_with(addresses: [&str; 2]) -> String {
    let folder = tempfile::tempdir().unwrap();
    let settings = Settings::read(&write_settings(folder.path(), addresses)).unwrap();
    start(settings).await.err().unwrap().to_string()
}

#[tokio::test]
async fn the_program_fails_without_its_settings() {
    let output = program(Path::new("nowhere/server.toml")).output().await.unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output).contains("nowhere/server.toml"), "{}", text_of(&output));
}

#[cfg(unix)]
#[tokio::test]
async fn the_program_ends_well_when_the_system_stops_it() {
    let folder = tempfile::tempdir().unwrap();
    let output = output_after_terminating(program(&write_settings(folder.path(), [FREE, FREE]))).await;
    let text = text_of(&output);
    assert_eq!(output.status.code(), Some(0), "{text}");
    for expected in ["the API is listening", "the terminals' port is listening", "stopped"] {
        assert!(text.contains(expected), "it doesn't say {expected}: {text}");
    }
    assert!(!text.contains("s3cr3t-word"), "{text}");
    assert_eq!(std::fs::read_dir(folder.path().join("logs")).unwrap().count(), 1);
}

#[cfg(unix)]
async fn output_after_terminating(mut program: Command) -> Output {
    let running = program.spawn().unwrap();
    tokio::time::sleep(Duration::from_millis(500)).await;
    let id = running.id().unwrap().to_string();
    Command::new("kill").args(["-TERM", &id]).status().await.unwrap();
    running.wait_with_output().await.unwrap()
}
