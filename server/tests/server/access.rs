use axum::body::Body;
use axum::http::{Request, StatusCode};
use server::api::{ApiState, allowed_origins, router};

use crate::support::{api_state, ask, json_of, unreachable_database};

const DEVELOPMENT_PAGE: &str = "http://localhost:1420";

fn state_of(development: bool) -> ApiState {
    ApiState { allowed_origins: allowed_origins(development), ..api_state(unreachable_database()) }
}

fn from_page(origin: &str) -> Request<Body> {
    let request = Request::get("/api/health").header("host", "127.0.0.1:8080");
    request.header("origin", origin).body(Body::empty()).unwrap()
}

fn sent_to(host: &str) -> Request<Body> {
    Request::get("/api/health").header("host", host).body(Body::empty()).unwrap()
}

async fn status_of(development: bool, request: Request<Body>) -> StatusCode {
    ask(&router(state_of(development)), request).await.status()
}

#[tokio::test]
async fn the_window_of_the_application_is_accepted() {
    for origin in ["tauri://localhost", "http://tauri.localhost"] {
        let response = ask(&router(state_of(false)), from_page(origin)).await;
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()["access-control-allow-origin"], origin);
    }
}

#[tokio::test]
async fn other_web_pages_are_refused() {
    for origin in ["http://example.com", "http://localhost:3000", "null", "tauri://localhost.example.com"] {
        let (status, body) = json_of(ask(&router(state_of(true)), from_page(origin)).await).await;
        assert_eq!(status, StatusCode::FORBIDDEN, "{origin}");
        assert_eq!(body["error"]["code"], "forbidden_origin");
    }
}

#[tokio::test]
async fn the_development_page_is_only_for_development() {
    assert_eq!(status_of(true, from_page(DEVELOPMENT_PAGE)).await, StatusCode::OK);
    assert_eq!(status_of(false, from_page(DEVELOPMENT_PAGE)).await, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn a_page_whose_domain_points_to_this_pc_is_refused() {
    for host in ["example.com:8080", "127.0.0.1.example.com:8080", "192.168.0.10:8080"] {
        assert_eq!(status_of(true, sent_to(host)).await, StatusCode::FORBIDDEN, "{host}");
    }
    for host in ["127.0.0.1:8080", "localhost:8080", "[::1]:8080"] {
        assert_eq!(status_of(true, sent_to(host)).await, StatusCode::OK, "{host}");
    }
}
