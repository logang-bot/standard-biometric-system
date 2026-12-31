//! The server's settings file.

mod api_address;
mod database_url;
mod terminals_address;

use std::path::{Path, PathBuf};

use serde::Deserialize;

pub use api_address::ApiAddress;
pub use database_url::DatabaseUrl;
pub use terminals_address::TerminalsAddress;

#[derive(Debug, thiserror::Error)]
pub enum SettingsError {
    #[error("the settings file {file} can't be read: {cause}")]
    Unreadable { file: PathBuf, cause: std::io::Error },
    #[error("the settings file {file} is not valid: {problem}")]
    Invalid { file: PathBuf, problem: String },
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Settings {
    pub database: DatabaseSettings,
    pub api: ApiSettings,
    pub terminals: TerminalsSettings,
    pub logs: LogSettings,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DatabaseSettings {
    pub url: DatabaseUrl,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ApiSettings {
    pub listen: ApiAddress,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TerminalsSettings {
    pub listen: TerminalsAddress,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct LogSettings {
    pub folder: PathBuf,
}

impl Settings {
    /// Reads the file. A relative log folder starts at the file's own folder,
    /// because a service runs in a folder of the system.
    pub fn read(file: &Path) -> Result<Self, SettingsError> {
        let text = std::fs::read_to_string(file)
            .map_err(|cause| SettingsError::Unreadable { file: file.to_owned(), cause })?;
        let mut settings = parse(&text)
            .map_err(|problem| SettingsError::Invalid { file: file.to_owned(), problem })?;
        let own_folder = file.parent().unwrap_or(Path::new(""));
        settings.logs.folder = own_folder.join(&settings.logs.folder);
        Ok(settings)
    }
}

fn parse(text: &str) -> Result<Settings, String> {
    let document = toml::Deserializer::parse(text).map_err(|error| syntax_problem(text, &error))?;
    serde_path_to_error::deserialize(document)
        .map_err(|error| value_problem(&error.path().to_string(), error.inner().message()))
}

/// Gives only the line number: the library's own text quotes the line, which
/// can have the password.
fn syntax_problem(text: &str, error: &toml::de::Error) -> String {
    let start = error.span().map_or(0, |span| span.start);
    let line = text[..start].lines().count().max(1);
    format!("line {line} is not written correctly")
}

fn value_problem(setting: &str, message: &str) -> String {
    if setting.starts_with("database") {
        return format!("database.url {}", database_url::EXPECTED);
    }
    match setting {
        "." => message.to_owned(),
        _ => format!("{setting}: {message}"),
    }
}
