//! The server's tests. They are one program, so that they build quickly.
//! Those that need a database get one of their own from `sqlx::test`.

mod access;
mod connecting;
mod events;
mod health;
mod log_file;
mod migrations;
mod punches;
mod settings;
mod stopping;
mod support;
mod terminals;
