//! The log, on the console and in one file a day.

use std::path::Path;

use tracing_appender::non_blocking::WorkerGuard;
use tracing_appender::rolling::{InitError, RollingFileAppender, Rotation};
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;
use tracing_subscriber::{EnvFilter, fmt};

const FILES_KEPT: usize = 14;

/// Writes the pending lines when it is dropped, so keep it until the end.
pub type LogGuard = WorkerGuard;

/// Starts the log. `RUST_LOG` changes its level, which is `info` by default.
pub fn start(folder: &Path) -> Result<LogGuard, Box<dyn std::error::Error>> {
    std::fs::create_dir_all(folder)?;
    let (file, guard) = tracing_appender::non_blocking(daily_file(folder)?);
    let level = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"));
    let console = fmt::layer();
    let in_file = fmt::layer().with_ansi(false).with_writer(file);
    tracing_subscriber::registry().with(level).with(console).with(in_file).try_init()?;
    Ok(guard)
}

/// The file of today. Creating it removes the ones over the limit.
pub fn daily_file(folder: &Path) -> Result<RollingFileAppender, InitError> {
    RollingFileAppender::builder()
        .rotation(Rotation::DAILY)
        .filename_prefix("attendance")
        .filename_suffix("log")
        .max_log_files(FILES_KEPT)
        .build(folder)
}
