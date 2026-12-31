use std::time::Duration;

use server::api;
use server::receiver::Limits;
use server::startup::serve;
use server::terminals::{MOST_PENDING, TerminalName, TerminalStatus, approve, block, list, record_contact};
use sqlx::PgPool;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

use crate::support::people::actor_in;
use crate::support::data::approved_terminal;
use crate::support::log::CapturedLog;
use crate::support::terminal_side::{SHORT_LIMITS, TerminalsPort};
use crate::support::{api_state, ask, get, json_of, unreachable_database};

const REFUSED: (u16, &str) = (403, "ERROR");

fn is(answer: &(u16, String), expected: (u16, &str)) -> bool {
    (answer.0, answer.1.as_str()) == expected
}

#[sqlx::test]
async fn only_the_paths_of_a_terminal_are_answered(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    for path in ["/api/punches", "/api/health", "/", "/iclock", "/iclock/other?SN=SIM0001", "/iclock/registry"] {
        assert_eq!(port.get(path).await, (404, "ERROR".into()), "{path}");
    }
    assert!(list(&pool).await.unwrap().is_empty());
}

#[tokio::test]
async fn the_port_of_the_api_does_not_answer_a_terminal() {
    let api = api::router(api_state(unreachable_database()));
    let (status, body) = json_of(ask(&api, get("/iclock/cdata?SN=SIM0001")).await).await;
    assert_eq!((status.as_u16(), body["error"]["code"].as_str()), (404, Some("not_found")));
}

#[sqlx::test]
async fn a_message_without_a_valid_serial_number_is_refused(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    let too_long = "A".repeat(33);
    for serial_number in
        ["", "?SN=", "?SN=SIM%200001", "?SN=%3Cb%3E", "?SN=a%00b", "?SN=1&SN=2", &format!("?SN={too_long}")]
    {
        let answer = port.get(&format!("/iclock/cdata{serial_number}")).await;
        assert!(is(&answer, (400, "ERROR")), "{serial_number}: {answer:?}");
    }
    assert!(list(&pool).await.unwrap().is_empty());
    let longest = "a-B_9".repeat(6) + "42";
    assert!(is(&port.get(&format!("/iclock/cdata?SN={longest}")).await, REFUSED));
    assert_eq!(list(&pool).await.unwrap()[0].serial_number, longest);
}

#[sqlx::test]
async fn a_pending_terminal_is_refused_from_its_first_message_until_it_is_approved(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    for path in ["/iclock/cdata", "/iclock/getrequest", "/iclock/ping", "/iclock/cdata.aspx"] {
        let answer = port.get(&format!("{path}?SN=SIM0001&options=all")).await;
        assert!(is(&answer, REFUSED), "{path}: {answer:?}");
    }
    let pending = list(&pool).await.unwrap();
    assert_eq!((pending.len(), pending[0].status), (1, TerminalStatus::Pending));

    approve(&actor_in(&pool).await, pending[0].id, &TerminalName::parse("Entrada").unwrap()).await.unwrap();
    assert_eq!(port.get("/iclock/cdata?SN=SIM0001&options=all").await.0, 200);
}

#[sqlx::test]
async fn a_blocked_terminal_is_refused_and_its_contact_is_kept(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    let terminal = approved_terminal(&pool, "SIM0001").await;
    let blocked = block(&actor_in(&pool).await, terminal.id).await.unwrap();
    let answer = port.post("/iclock/cdata?SN=SIM0001&table=ATTLOG", "17\t2026-12-28 08:33:10\t0\t1").await;
    assert!(is(&answer, REFUSED), "{answer:?}");
    let saved: i64 = sqlx::query_scalar("SELECT count(*) FROM punches").fetch_one(&pool).await.unwrap();
    assert_eq!(saved, 0);
    assert!(list(&pool).await.unwrap()[0].last_contact_at > blocked.last_contact_at);
}

#[sqlx::test]
async fn one_pending_terminal_too_many_is_refused_and_named_in_the_log(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    for number in 0..MOST_PENDING {
        record_contact(&pool, &format!("SIM{number:04}")).await.unwrap().unwrap();
    }
    let log = CapturedLog::start();
    assert!(is(&port.get("/iclock/cdata?SN=ONE-TOO-MANY").await, REFUSED));
    assert!(log.text().contains("ONE-TOO-MANY"), "{}", log.text());
    assert_eq!(list(&pool).await.unwrap().len(), MOST_PENDING as usize);
}

#[sqlx::test]
async fn an_approved_terminal_gets_options_that_only_ask_for_punches(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let (status, options) = port.get("/iclock/cdata?SN=SIM0001&options=all").await;
    assert_eq!(status, 200);
    let lines: Vec<_> = options.lines().collect();
    assert_eq!(lines[0], "GET OPTION FROM: SIM0001");
    for expected in ["TransFlag=TransData AttLog", "Realtime=1", "TimeZone=-4", "ATTLOGStamp=None"] {
        assert!(lines.contains(&expected), "{expected} is not in {options}");
    }
    assert_eq!(port.get("/iclock/cdata.aspx?SN=SIM0001&options=all").await, (200, options));
}

#[sqlx::test]
async fn messages_without_data_are_answered_with_ok(pool: PgPool) {
    let port = TerminalsPort::open(&pool).await;
    let before = approved_terminal(&pool, "SIM0001").await;
    for path in
        ["/iclock/getrequest", "/iclock/ping", "/iclock/devicecmd", "/iclock/devicecmd.aspx", "/iclock/ping.aspx"]
    {
        assert_eq!(port.get(&format!("{path}?SN=SIM0001")).await, (200, "OK".into()), "{path}");
    }
    assert_eq!(port.post("/iclock/devicecmd?SN=SIM0001", "ID=1&Return=0&CMD=DATA").await, (200, "OK".into()));
    assert!(list(&pool).await.unwrap()[0].last_contact_at > before.last_contact_at);
}

#[tokio::test]
async fn without_a_database_the_answer_is_an_error() {
    let port = TerminalsPort::new(unreachable_database(), Limits::default());
    assert_eq!(port.get("/iclock/cdata?SN=SIM0001").await, (503, "ERROR".into()));
}

/// Everything the port answers to these bytes, until it closes the connection.
async fn answer_to(address: std::net::SocketAddr, bytes: &[u8]) -> String {
    let mut connection = TcpStream::connect(address).await.unwrap();
    connection.write_all(bytes).await.unwrap();
    let mut answer = String::new();
    let reading = connection.read_to_string(&mut answer);
    tokio::time::timeout(Duration::from_secs(5), reading).await.expect("it never gave up").unwrap();
    answer
}

#[sqlx::test]
async fn a_message_that_takes_too_long_is_cut_while_others_are_answered(pool: PgPool) {
    let port = TerminalsPort::open_with(&pool, SHORT_LIMITS).await;
    approved_terminal(&pool, "SIM0001").await;
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let serving = tokio::spawn(port.receiver.serve(listener, std::future::pending()));

    let slow_headers = answer_to(address, b"GET /iclock/ping?SN=SIM0001 HTTP/1.1\r\nhost: a\r\n");
    let slow_body = b"POST /iclock/cdata?SN=SIM0001&table=ATTLOG HTTP/1.1\r\nhost: a\r\ncontent-length: 900\r\n\
        connection: close\r\n\r\n17";
    let normal =
        answer_to(address, b"GET /iclock/ping?SN=SIM0001 HTTP/1.1\r\nhost: a\r\nconnection: close\r\n\r\n");
    let (slow_headers, slow_body, normal) = tokio::join!(slow_headers, answer_to(address, slow_body), normal);
    assert!(!slow_headers.contains("200"), "{slow_headers}");
    assert!(slow_body.starts_with("HTTP/1.1 408") && !slow_body.contains("OK"), "{slow_body}");
    assert!(normal.starts_with("HTTP/1.1 200") && normal.ends_with("OK"), "{normal}");
    serving.abort();
}

#[sqlx::test]
async fn an_upload_in_progress_is_answered_before_stopping(pool: PgPool) {
    let TerminalsPort { receiver, database, .. } = TerminalsPort::open(&pool).await;
    approved_terminal(&pool, "SIM0001").await;
    let [for_api, for_terminals] =
        [TcpListener::bind("127.0.0.1:0").await.unwrap(), TcpListener::bind("127.0.0.1:0").await.unwrap()];
    let address = for_terminals.local_addr().unwrap();
    let api = api::router(api_state(database.clone()));
    let server = serve(for_api, api, database).with_terminals(for_terminals, receiver);
    assert_eq!(server.terminals_address, Some(address));

    let mut upload = TcpStream::connect(address).await.unwrap();
    let head = "POST /iclock/cdata?SN=SIM0001&table=ATTLOG HTTP/1.1\r\nhost: a\r\ncontent-length: 28\r\n\r\n";
    upload.write_all(head.as_bytes()).await.unwrap();
    tokio::time::sleep(Duration::from_millis(100)).await;
    let stopping = tokio::spawn(server.stop());
    tokio::time::sleep(Duration::from_millis(100)).await;
    upload.write_all(b"17\t2026-12-28 08:33:10\t0\t1\r\n").await.unwrap();

    let mut answer = String::new();
    upload.read_to_string(&mut answer).await.unwrap();
    stopping.await.unwrap();
    assert!(answer.starts_with("HTTP/1.1 200") && answer.ends_with("OK: 1"), "{answer}");
    assert!(TcpStream::connect(address).await.is_err(), "it still accepts connections");
}

#[test]
fn the_usual_limits_are_5_mb_and_30_seconds() {
    let limits = Limits::default();
    assert_eq!((limits.upload_bytes, limits.message_time), (5 * 1024 * 1024, Duration::from_secs(30)));
}
