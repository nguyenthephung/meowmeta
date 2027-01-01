const DEFAULT_PLAY_URL: &str = "https://play.meowmeta.thephung.io.vn";

fn resolve_play_url() -> String {
    if let Ok(url) = std::env::var("MEOWMETA_PLAY_URL") {
        let trimmed = url.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if let Some(url) = option_env!("MEOWMETA_PLAY_URL") {
        let trimmed = url.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    DEFAULT_PLAY_URL.to_string()
}

#[tauri::command]
fn get_play_url() -> String {
    resolve_play_url()
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_play_url])
        .run(tauri::generate_context!())
        .expect("error while running MeowMeta desktop application");
}
