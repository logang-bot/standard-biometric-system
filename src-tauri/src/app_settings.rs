//! The application's own settings: where the server is.

use std::net::Ipv4Addr;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::Url;

const DEFAULT_ADDRESS: &str = "http://127.0.0.1:8080";

/// The page has a Spanish text for each one.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Problem {
    Damaged,
    InvalidAddress,
    OtherPc,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct SettingsFailure {
    pub file: PathBuf,
    pub problem: Problem,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SettingsFile {
    server_url: String,
}

/// The server's address. Without a file, it is the normal one.
pub fn server_address(file: &Path) -> Result<String, SettingsFailure> {
    if !file.exists() {
        return Ok(DEFAULT_ADDRESS.to_owned());
    }
    read(file).map_err(|problem| SettingsFailure { file: file.to_owned(), problem })
}

fn read(file: &Path) -> Result<String, Problem> {
    let text = std::fs::read_to_string(file).map_err(|_| Problem::Damaged)?;
    let settings: SettingsFile = serde_json::from_str(&text).map_err(|_| Problem::Damaged)?;
    checked(&settings.server_url)
}

fn checked(address: &str) -> Result<String, Problem> {
    let mut url = Url::parse(address).map_err(|_| Problem::InvalidAddress)?;
    if url.scheme() != "http" || url.path() != "/" || url.query().is_some() {
        return Err(Problem::InvalidAddress);
    }
    let this_pc = address_in_this_pc(url.host_str().unwrap_or_default())?;
    url.set_ip_host(this_pc.into()).map_err(|()| Problem::InvalidAddress)?;
    Ok(url.origin().ascii_serialization())
}

/// Always IPv4, because the server listens on it and the window's security
/// policy allows nothing else.
fn address_in_this_pc(host: &str) -> Result<Ipv4Addr, Problem> {
    if host == "localhost" {
        return Ok(Ipv4Addr::LOCALHOST);
    }
    let ip: Ipv4Addr = host.parse().map_err(|_| Problem::OtherPc)?;
    if ip.is_loopback() { Ok(ip) } else { Err(Problem::OtherPc) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn address_from(text: &str) -> Result<String, Problem> {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join("settings.json");
        std::fs::write(&file, text).unwrap();
        server_address(&file).map_err(|failure| {
            assert_eq!(failure.file, file);
            failure.problem
        })
    }

    #[test]
    fn without_a_file_it_is_the_normal_address() {
        let address = server_address(Path::new("/nowhere/settings.json"));
        assert_eq!(address, Ok("http://127.0.0.1:8080".to_owned()));
    }

    #[test]
    fn another_port_is_used() {
        let expected = Ok("http://127.0.0.1:9000".to_owned());
        assert_eq!(address_from(r#"{ "serverUrl": "http://127.0.0.1:9000" }"#), expected);
        assert_eq!(address_from(r#"{ "serverUrl": "http://127.0.0.1:9000/" }"#), expected);
        assert_eq!(address_from(r#"{ "serverUrl": "http://localhost:9000" }"#), expected);
    }

    #[test]
    fn a_damaged_file_is_explained() {
        for text in ["", "{", "[]", r#"{ "serverUrl": 5 }"#, r#"{ "server": "http://127.0.0.1" }"#] {
            assert_eq!(address_from(text), Err(Problem::Damaged), "{text}");
        }
    }

    #[test]
    fn an_address_that_is_not_valid_is_explained() {
        for address in ["127.0.0.1:8080", "ftp://127.0.0.1", "http://127.0.0.1:8080/api", "http://"] {
            let text = format!(r#"{{ "serverUrl": "{address}" }}"#);
            assert_eq!(address_from(&text), Err(Problem::InvalidAddress), "{address}");
        }
    }

    #[test]
    fn another_pc_is_explained() {
        for address in ["http://192.168.0.10:8080", "http://server:8080", "http://127.0.0.1.example.com"] {
            let text = format!(r#"{{ "serverUrl": "{address}" }}"#);
            assert_eq!(address_from(&text), Err(Problem::OtherPc), "{address}");
        }
    }

    #[test]
    fn the_page_gets_the_names_it_knows() {
        let failure = SettingsFailure { file: "/a/settings.json".into(), problem: Problem::OtherPc };
        let expected = serde_json::json!({ "file": "/a/settings.json", "problem": "other_pc" });
        assert_eq!(serde_json::to_value(failure).unwrap(), expected);
    }
}
