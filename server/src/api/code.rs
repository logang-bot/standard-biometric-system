use axum::http::StatusCode;

/// Why the API refuses a request. `name` is stable, and the application
/// chooses the Spanish text from it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Code {
    pub name: &'static str,
    pub(super) status: StatusCode,
    pub(super) message: &'static str,
}

impl Code {
    const fn new(status: StatusCode, name: &'static str, message: &'static str) -> Self {
        Self { name, status, message }
    }
}

macro_rules! codes {
    ($($constant:ident = $status:ident, $name:literal, $message:literal;)*) => {
        $(pub const $constant: Code = Code::new(StatusCode::$status, $name, $message);)*

        /// Every code, for the application's test of its texts.
        pub const ALL: &[Code] = &[$($constant),*];
    };
}

codes! {
    FORBIDDEN_ORIGIN = FORBIDDEN, "forbidden_origin", "this page may not use the API";
    NOT_FOUND = NOT_FOUND, "not_found", "there is nothing at this address";
    BAD_REQUEST = BAD_REQUEST, "bad_request", "the request is not valid";
    INVALID_NAME = BAD_REQUEST, "invalid_name", "the name is empty or too long";
    INVALID_USERNAME = BAD_REQUEST, "invalid_username", "the username is not valid";
    INVALID_PASSWORD = BAD_REQUEST, "invalid_password", "the password must have 8 to 128 characters";
    SAME_PASSWORD = BAD_REQUEST, "same_password", "the new password is the same as the current one";
    SESSION_REQUIRED = UNAUTHORIZED, "session_required", "an open session is needed";
    WRONG_CREDENTIALS = UNAUTHORIZED, "wrong_credentials", "the username or the password is wrong";
    FORBIDDEN_ROLE = FORBIDDEN, "forbidden_role", "the role of this user doesn't allow it";
    PASSWORD_CHANGE_REQUIRED = FORBIDDEN, "password_change_required", "a password of one's own is needed first";
    WRONG_PASSWORD = FORBIDDEN, "wrong_password", "this isn't the current password";
    WRONG_RECOVERY_CODE = FORBIDDEN, "wrong_recovery_code", "the recovery code is wrong or was already used";
    NAME_TAKEN = CONFLICT, "name_taken", "another approved terminal has this name";
    USERNAME_TAKEN = CONFLICT, "username_taken", "another user has this username";
    LAST_ADMIN = CONFLICT, "last_admin", "there must be another active admin first";
    SETUP_DONE = CONFLICT, "setup_done", "there is already an admin";
    NOT_AN_ADMIN = CONFLICT, "not_an_admin", "this username is not of an active admin";
    TERMINAL_STATUS_CHANGED = CONFLICT, "terminal_status_changed", "the state of the terminal had already changed";
    TOO_MANY_ATTEMPTS = TOO_MANY_REQUESTS, "too_many_attempts", "too many wrong attempts in a row";
    DATABASE_UNAVAILABLE = SERVICE_UNAVAILABLE, "database_unavailable", "the database is not connected";
    INTERNAL = INTERNAL_SERVER_ERROR, "internal", "unexpected error";
}
