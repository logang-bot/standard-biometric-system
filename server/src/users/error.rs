const USERNAMES: &str = "users_username_key";

#[derive(Debug, thiserror::Error)]
pub enum UserError {
    #[error("there is no user with this id")]
    NotFound,
    #[error("another user has this username")]
    UsernameTaken,
    #[error("there must be another active admin first")]
    LastAdmin,
    #[error("an admin can't give a temporary password to themselves")]
    OwnPassword,
    #[error(transparent)]
    Database(sqlx::Error),
}

impl From<sqlx::Error> for UserError {
    fn from(error: sqlx::Error) -> Self {
        let constraint = error.as_database_error().and_then(|cause| cause.constraint());
        if constraint == Some(USERNAMES) { Self::UsernameTaken } else { Self::Database(error) }
    }
}
