use std::path::{Path, PathBuf};

use server::settings::{DatabaseUrl, Settings};
use tempfile::TempDir;

const SECRET: &str = "s3cr3t-word";
const URL: &str = "postgres://ana:s3cr3t-word@127.0.0.1:5432/attendance";

fn text(url: &str, listen: &str) -> String {
    format!("[database]\nurl = \"{url}\"\n[api]\nlisten = \"{listen}\"\n[logs]\nfolder = \"logs\"\n")
}

fn written(text: &str) -> (TempDir, PathBuf) {
    let folder = tempfile::tempdir().unwrap();
    let file = folder.path().join("server.toml");
    std::fs::write(&file, text).unwrap();
    (folder, file)
}

fn error_of(text: &str) -> String {
    let (_folder, file) = written(text);
    let error = Settings::read(&file).unwrap_err().to_string();
    assert!(error.contains("server.toml"), "it doesn't name the file: {error}");
    assert!(!error.contains(SECRET), "it shows the password: {error}");
    error
}

#[test]
fn valid_settings_are_read() {
    let (folder, file) = written(&text(URL, "127.0.0.1:9000"));
    let settings = Settings::read(&file).unwrap();
    assert_eq!(settings.api.listen.socket_address().to_string(), "127.0.0.1:9000");
    assert_eq!(settings.logs.folder, folder.path().join("logs"));
    assert_eq!(settings.database.url.options().get_port(), 5432);
}

#[test]
fn the_example_is_valid() {
    let example = Path::new(env!("CARGO_MANIFEST_DIR")).join("server.example.toml");
    Settings::read(&example).unwrap();
}

#[test]
fn a_missing_file_is_named() {
    let error = Settings::read(Path::new("/nowhere/server.toml")).unwrap_err().to_string();
    assert!(error.contains("/nowhere/server.toml"), "{error}");
}

#[test]
fn a_wrong_setting_is_named() {
    let port = error_of(&text(URL, "127.0.0.1:99999"));
    assert!(port.contains("api.listen: must be an IP address and a port"), "{port}");
    let network = error_of(&text(URL, "0.0.0.0:8080"));
    assert!(network.contains("api.listen: this version only accepts an address of the same PC"), "{network}");
    let misspelt = error_of(&text(URL, "127.0.0.1:8080").replace("listen", "lisen"));
    assert!(misspelt.contains("lisen"), "{misspelt}");
}

#[test]
fn a_wrong_database_address_never_shows_the_password() {
    let other_kind = error_of(&text(&URL.replace("postgres:", "mysql:"), "127.0.0.1:8080"));
    let not_encoded = error_of(&text(&URL.replace("5432", "port"), "127.0.0.1:8080"));
    let misspelt = error_of(&text(URL, "127.0.0.1:8080").replace("url", "ulr"));
    for error in [other_kind, not_encoded, misspelt] {
        assert!(error.contains("database.url must be a PostgreSQL address"), "{error}");
    }
}

#[test]
fn a_line_written_wrongly_gives_only_its_number() {
    let error = error_of(&text(URL, "127.0.0.1:8080").replace("attendance\"", "attendance"));
    assert!(error.contains("line 2 is not written correctly"), "{error}");
}

#[test]
fn printing_the_database_address_leaves_out_the_password() {
    let url = DatabaseUrl::parse(URL).unwrap();
    assert_eq!(url.to_string(), "attendance at 127.0.0.1:5432 as ana");
    assert!(!format!("{url:?} {url:#?}").contains(SECRET));
}
