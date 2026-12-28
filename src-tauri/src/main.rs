//! The desktop application. It opens the window and tells the page where the
//! server is. It neither starts nor stops the server.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app_settings;

use serde_json::json;
use tauri::{App, AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

const MAIN_WINDOW: &str = "main";
const SETTINGS_FILE: &str = "settings.json";

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _arguments, _folder| show_window(app)))
        .setup(open_window)
        .run(tauri::generate_context!())
        .expect("the application could not start");
}

/// Shows the window that is already open when someone launches a second copy.
fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _best_effort = window.unminimize().and(window.show()).and(window.set_focus());
    }
}

/// The scheme is fixed because the server only accepts these exact origins.
fn open_window(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let backend = backend_info(app)?;
    WebviewWindowBuilder::new(app, MAIN_WINDOW, WebviewUrl::default())
        .title("Asistencia")
        .inner_size(1100.0, 720.0)
        .min_inner_size(720.0, 480.0)
        .use_https_scheme(false)
        .initialization_script(format!("window.__BACKEND__ = Object.freeze({backend});"))
        .build()?;
    Ok(())
}

fn backend_info(app: &App) -> tauri::Result<serde_json::Value> {
    let file = app.path().app_config_dir()?.join(SETTINGS_FILE);
    Ok(match app_settings::server_address(&file) {
        Ok(address) => json!({ "baseUrl": address }),
        Err(failure) => json!({ "settingsError": failure }),
    })
}
