//! Who may call the API until there is a login: programs of this PC and the
//! application's own window, but no other web page.

use std::net::IpAddr;

use axum::extract::{Request, State};
use axum::http::uri::Authority;
use axum::http::{HeaderMap, HeaderValue, Method, header};
use axum::middleware::Next;
use axum::response::Response;
use tower_http::cors::{AllowOrigin, CorsLayer};

use super::{ApiError, ApiState};

const WINDOW_ON_LINUX: &str = "tauri://localhost";
const WINDOW_ON_WINDOWS: &str = "http://tauri.localhost";
const DEVELOPMENT_PAGE: &str = "http://localhost:1420";

pub fn allowed_origins(development: bool) -> Vec<&'static str> {
    let mut origins = vec![WINDOW_ON_LINUX, WINDOW_ON_WINDOWS];
    if development {
        origins.push(DEVELOPMENT_PAGE);
    }
    origins
}

pub(super) fn cors(origins: &[&'static str]) -> CorsLayer {
    let origins = origins.iter().copied().map(HeaderValue::from_static);
    CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::PATCH, Method::DELETE])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE])
}

pub(super) async fn only_this_application(
    State(state): State<ApiState>,
    request: Request,
    next: Next,
) -> Result<Response, ApiError> {
    let headers = request.headers();
    if !comes_from_allowed_origin(headers, &state.allowed_origins) || !was_sent_to_this_pc(headers) {
        return Err(ApiError::ForbiddenOrigin);
    }
    Ok(next.run(request).await)
}

/// Only browsers send an origin. Other programs of this PC are accepted.
fn comes_from_allowed_origin(headers: &HeaderMap, allowed: &[&str]) -> bool {
    headers
        .get(header::ORIGIN)
        .is_none_or(|origin| allowed.iter().any(|allowed| origin == allowed))
}

/// A web page can make its own domain point to this PC, and then its requests
/// have no origin. They still have the domain as their host.
fn was_sent_to_this_pc(headers: &HeaderMap) -> bool {
    let host = headers.get(header::HOST).and_then(|host| host.to_str().ok());
    host.and_then(|host| host.parse::<Authority>().ok()).is_some_and(|authority| {
        let name = authority.host().trim_matches(['[', ']']);
        name == "localhost" || name.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
    })
}
