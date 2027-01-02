fn main() {
    // The live site may call only these of the program's own commands (see capabilities/default.json)
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["save_backup", "save_download", "backup_folder", "open_backup_folder", "notify", "open_link", "wish_scan", "wish_show", "list_backups", "read_backup", "install_update", "app_version", "window_frame", "win_min", "win_max", "win_full", "win_close", "win_zoom", "jot_list", "jot_done", "drag_put", "drag_out"]),
    ))
    .expect("failed to run tauri-build");
}
