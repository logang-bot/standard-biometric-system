//! The server's tests. They are one program, so that they build quickly.
//! Those that need a database get one of their own from `sqlx::test`.

mod access;
mod api_punches;
mod api_terminals;
mod connecting;
mod events;
mod health;
mod live;
mod log_file;
mod migrations;
mod punches;
mod receiver;
mod settings;
mod stopping;
mod support;
mod terminals;
mod uploads;
