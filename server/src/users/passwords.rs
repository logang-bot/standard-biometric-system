//! Replacing the hash of a password that a user chose by themselves.

use sqlx::PgConnection;

use super::User;
use super::user::with_user_columns;

/// Returns whether the user still had the password that was checked.
pub(crate) async fn replace_password(
    connection: &mut PgConnection,
    user_id: i64,
    [checked, new]: [&str; 2],
) -> Result<bool, sqlx::Error> {
    let replace = "UPDATE users SET password_hash = $3, password_is_temporary = false
        WHERE id = $1 AND password_hash = $2 AND active";
    let replaced = sqlx::query(replace).bind(user_id).bind(checked).bind(new).execute(connection).await?;
    Ok(replaced.rows_affected() == 1)
}

/// Gives nothing if they are no longer an active admin.
pub(crate) async fn recover_password(
    connection: &mut PgConnection,
    user_id: i64,
    new: &str,
) -> Result<Option<User>, sqlx::Error> {
    let recover = with_user_columns!(
        "UPDATE users SET password_hash = $2, password_is_temporary = false
         WHERE id = $1 AND active AND role = 'admin' RETURNING",
        ""
    );
    sqlx::query_as(recover).bind(user_id).bind(new).fetch_optional(connection).await
}
