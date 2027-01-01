fn main() {
    println!("cargo:rerun-if-env-changed=MEOWMETA_PLAY_URL");
    tauri_build::build()
}
