//! Who makes each request, and whether they may.

use axum::Router;
use axum::extract::{Request, State};
use axum::http::{HeaderMap, header};
use axum::middleware::{Next, from_fn_with_state};
use axum::response::Response;

use super::{ApiError, ApiState, code};
use crate::access::{Session, SessionKey, session};
use crate::users::{Role, User};

/// What a group of endpoints asks of whoever calls them.
#[derive(Clone, Copy)]
pub(super) enum Needs {
    /// Even with a temporary password.
    Session,
    OwnPassword,
    Admin,
}

impl Needs {
    fn check(self, user: &User) -> Result<(), ApiError> {
        match self {
            Self::Session => Ok(()),
            _ if user.password_is_temporary => Err(code::PASSWORD_CHANGE_REQUIRED.into()),
            Self::Admin if user.role != Role::Admin => Err(code::FORBIDDEN_ROLE.into()),
            _ => Ok(()),
        }
    }
}

/// An endpoint is protected by the group where it is registered. An address
/// that doesn't exist isn't, so it is still not found.
pub(super) fn guarded(endpoints: Router<ApiState>, needs: Needs, state: &ApiState) -> Router<ApiState> {
    endpoints.route_layer(from_fn_with_state((state.clone(), needs), let_in))
}

/// Leaves the session in the request, for the endpoints that need to know who
/// is acting.
async fn let_in(
    State((state, needs)): State<(ApiState, Needs)>,
    mut request: Request,
    next: Next,
) -> Result<Response, ApiError> {
    let session = session_of(&state, request.headers()).await?;
    needs.check(&session.user)?;
    request.extensions_mut().insert(session);
    Ok(next.run(request).await)
}

/// Without a database nobody knows whether the key is good, so it doesn't say
/// that it isn't.
async fn session_of(state: &ApiState, headers: &HeaderMap) -> Result<Session, ApiError> {
    let pool = state.pool()?;
    let key = key_in(headers).ok_or(code::SESSION_REQUIRED)?;
    session::find(pool, &key).await?.ok_or(code::SESSION_REQUIRED.into())
}

fn key_in(headers: &HeaderMap) -> Option<SessionKey> {
    let value = headers.get(header::AUTHORIZATION)?.to_str().ok()?;
    value.strip_prefix("Bearer ").map(SessionKey::from)
}
