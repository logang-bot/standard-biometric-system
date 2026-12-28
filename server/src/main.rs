//! The attendance server's program.

use std::error::Error;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use clap::Parser;
use server::settings::Settings;
use server::{logging, startup};

/// Attendance server.
#[derive(Parser)]
#[command(version)]
struct Arguments {
    /// The settings file. server.example.toml explains what goes in it.
    #[arg(long)]
    config: PathBuf,
}

#[tokio::main]
async fn main() -> ExitCode {
    match run(&Arguments::parse().config).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("The server could not start: {error}");
            ExitCode::FAILURE
        }
    }
}

async fn run(config: &Path) -> Result<(), Box<dyn Error>> {
    let settings = Settings::read(config)?;
    let _log = logging::start(&settings.logs.folder)?;
    let running = startup::start(settings).await?;
    asked_to_stop().await?;
    running.stop().await;
    Ok(())
}

#[cfg(unix)]
async fn asked_to_stop() -> std::io::Result<()> {
    use tokio::signal::unix::{SignalKind, signal};
    let mut terminate = signal(SignalKind::terminate())?;
    tokio::select! {
        result = tokio::signal::ctrl_c() => result,
        _ = terminate.recv() => Ok(()),
    }
}

#[cfg(windows)]
async fn asked_to_stop() -> std::io::Result<()> {
    use tokio::signal::windows::{ctrl_break, ctrl_shutdown};
    let (mut break_key, mut shutdown) = (ctrl_break()?, ctrl_shutdown()?);
    tokio::select! {
        result = tokio::signal::ctrl_c() => result,
        _ = break_key.recv() => Ok(()),
        _ = shutdown.recv() => Ok(()),
    }
}
