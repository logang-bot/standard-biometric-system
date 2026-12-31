//! The server's tests. They are one program, so that they build quickly.
//! Those that need a database get one of their own from `sqlx::test`.

mod access;
mod activity;
mod api_access;
mod api_admin;
mod api_punches;
mod api_terminals;
mod attempts;
mod channel_sessions;
mod company;
mod connecting;
mod events;
mod health;
mod leaks;
mod live;
mod log_file;
mod login;
mod migrations;
mod own_password;
mod punches;
mod receiver;
mod recovery;
mod roles;
mod secrets;
mod sessions;
mod settings;
mod setup;
mod stopping;
mod support;
mod terminals;
mod uploads;
mod users;
