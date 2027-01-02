// Tally for Windows: a window on the live Tally site, plus a tray icon, start with Windows,
// Ctrl+Alt+T to add a task from anywhere, weekly backups to Documents\Tally backups, notifications,
// Wishlist price checks (a store page opened in a hidden window, read by scan.js), and updates itself:
// it checks GitHub for a newer signed version, downloads it, and installs it while it's in the tray
// (or when you click Restart in Tally), then starts again on its own. Also takes in notes sent from Jot (jot-app/).
// The window has no Windows title bar: Tally draws its own thin bar (move, minimize, maximize, full screen with F11, close).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicU64, Ordering},
        mpsc, Mutex,
    },
    time::Duration,
};
use tauri::{
    WebviewUrl, WebviewWindowBuilder,
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_updater::{Update, UpdaterExt};

const KEEP_BACKUPS: usize = 13; // about 3 months of weekly backups

fn backup_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().document_dir().map_err(|e| e.to_string())?.join("Tally backups");
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

fn is_backup_name(n: &str) -> bool {
    n.starts_with("Tally backup ") && n.ends_with(".json") && !n.contains('/') && !n.contains('\\') && !n.contains("..")
}

/// Writes one backup file (the web app makes the content) and keeps only the newest ones.
#[tauri::command]
fn save_backup(app: AppHandle, name: String, content: String) -> Result<String, String> {
    if !is_backup_name(&name) {
        return Err("Not a Tally backup name".into());
    }
    let d = backup_dir(&app)?;
    let p = d.join(&name);
    fs::write(&p, content).map_err(|e| e.to_string())?;
    let mut files: Vec<String> = fs::read_dir(&d)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|n| is_backup_name(n))
        .collect();
    files.sort();
    files.reverse();
    for old in files.iter().skip(KEEP_BACKUPS) {
        let _ = fs::remove_file(d.join(old));
    }
    Ok(p.to_string_lossy().into_owned())
}

/// The backups in the folder, newest first: [[name, size in bytes], ...] (for "Test a backup")
#[tauri::command]
fn list_backups(app: AppHandle) -> Result<Vec<(String, u64)>, String> {
    let d = backup_dir(&app)?;
    let mut out: Vec<(String, u64)> = fs::read_dir(&d)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let n = e.file_name().into_string().ok()?;
            if !is_backup_name(&n) {
                return None;
            }
            Some((n, e.metadata().map(|m| m.len()).unwrap_or(0)))
        })
        .collect();
    out.sort();
    out.reverse();
    Ok(out)
}

/// One backup file's text, to check it can be restored (nothing is changed)
#[tauri::command]
fn read_backup(app: AppHandle, name: String) -> Result<String, String> {
    if !is_backup_name(&name) {
        return Err("Not a Tally backup name".into());
    }
    fs::read_to_string(backup_dir(&app)?.join(&name)).map_err(|e| e.to_string())
}

#[tauri::command]
fn backup_folder(app: AppHandle) -> Result<String, String> {
    Ok(backup_dir(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
fn open_backup_folder(app: AppHandle) -> Result<(), String> {
    let d = backup_dir(&app)?;
    std::process::Command::new("explorer").arg(d).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

/// A file name Windows accepts
fn clean_name(name: &str) -> String {
    let clean: String = name
        .chars()
        .map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { ' ' } else { c })
        .collect();
    let clean = clean.trim().trim_matches('.').trim();
    if clean.is_empty() { "Tally file".into() } else { clean.into() }
}

/// A file from Tally (a note's photo or PDF, a document) saved in Downloads, then shown in File Explorer.
/// (A plain web download did nothing in the program's window.) Same name taken: "name (2).jpg" and so on.
#[tauri::command]
fn save_download(app: AppHandle, name: String, data: String) -> Result<String, String> {
    let clean = clean_name(&name);
    let clean = clean.as_str();
    let bytes = unb64(&data).ok_or("The file came through broken")?;
    let d = app.path().download_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    let (stem, ext) = match clean.rfind('.') {
        Some(i) if i > 0 => (&clean[..i], &clean[i..]),
        _ => (clean, ""),
    };
    let mut p = d.join(clean);
    let mut k = 2;
    while p.exists() && k < 1000 {
        p = d.join(format!("{stem} ({k}){ext}"));
        k += 1;
    }
    fs::write(&p, bytes).map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        let _ = std::process::Command::new("explorer").arg(format!("/select,{}", p.to_string_lossy())).spawn();
    }
    Ok(p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default())
}

/// Until December 2026 PDFs could be edited in another program, on copies kept in pdf-edit/<key>/. Removes the ones Tally
/// already has (`seen` holds the version it took in); one with changes it never got is left alone.
fn drop_pdf_copies(base: PathBuf) {
    let Ok(rd) = fs::read_dir(&base) else { return };
    for d in rd.filter_map(|e| e.ok()).map(|e| e.path()) {
        let Ok(files) = fs::read_dir(&d) else { continue };
        let pdf = files.filter_map(|e| e.ok()).map(|e| e.path()).find(|p| p.extension().map(|x| x.eq_ignore_ascii_case("pdf")).unwrap_or(false));
        let stamp = pdf.and_then(|p| fs::metadata(p).ok()).and_then(|m| {
            let t = m.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?;
            Some(format!("{}-{}", t.as_nanos(), m.len()))
        });
        if stamp.is_some() && fs::read_to_string(d.join("seen")).ok() == stamp {
            let _ = fs::remove_dir_all(&d);
        }
    }
    let _ = fs::remove_dir(&base); // only when it's empty
}

/// Standard base64 (what the page's FileReader gives), without an extra crate
fn unb64(s: &str) -> Option<Vec<u8>> {
    let val = |c: u8| -> Option<u32> {
        match c {
            b'A'..=b'Z' => Some((c - b'A') as u32),
            b'a'..=b'z' => Some((c - b'a' + 26) as u32),
            b'0'..=b'9' => Some((c - b'0' + 52) as u32),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    };
    let src: Vec<u8> = s.bytes().filter(|c| !c.is_ascii_whitespace() && *c != b'=').collect();
    let mut out = Vec::with_capacity(src.len() * 3 / 4);
    for ch in src.chunks(4) {
        let mut n = 0u32;
        for (i, &c) in ch.iter().enumerate() {
            n |= val(c)? << (18 - 6 * i);
        }
        let b = [(n >> 16) as u8, (n >> 8) as u8, n as u8];
        let keep = match ch.len() { 4 => 3, 3 => 2, 2 => 1, _ => return None };
        out.extend_from_slice(&b[..keep]);
    }
    Some(out)
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) {
    let _ = app.notification().builder().title(title).body(body).show();
}

/// Where Google Chrome is installed on this computer (the usual places), if it is
#[cfg(windows)]
fn chrome_exe() -> Option<PathBuf> {
    ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"]
        .iter()
        .filter_map(|v| std::env::var_os(v))
        .map(|d| PathBuf::from(d).join("Google").join("Chrome").join("Application").join("chrome.exe"))
        .find(|p| p.is_file())
}

/// Whether the Steam app is installed (it registers steam:// links with Windows)
#[cfg(windows)]
fn steam_installed() -> bool {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("reg")
        .args(["query", r"HKEY_CLASSES_ROOT\steam\Shell\Open\Command"])
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .creation_flags(0x0800_0000) // CREATE_NO_WINDOW: no console flashing up
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

/// Opens an outside link (news, links in notes) in the normal browser; the program's own window can't open new windows.
/// browser "chrome" (Wishlist listings): Google Chrome if it's installed, otherwise the normal browser.
/// browser "steam" (Steam store pages): the Steam app if it's installed, otherwise Chrome, otherwise the normal browser.
#[tauri::command]
fn open_link(app: AppHandle, url: String, browser: Option<String>) -> Result<(), String> {
    let u = url.trim();
    let low = u.to_ascii_lowercase();
    if !(low.starts_with("https://") || low.starts_with("http://") || low.starts_with("mailto:")) || u.len() > 4000 {
        return Err("Only web and email links".into());
    }
    #[cfg(windows)]
    {
        // A Steam store page opens in the Steam app: steam://openurl/<the page> shows that exact page there
        if browser.as_deref() == Some("steam")
            && (low.starts_with("https://store.steampowered.com/") || low.starts_with("https://steamcommunity.com/"))
            && steam_installed()
            && app.opener().open_url(format!("steam://openurl/{u}"), None::<&str>).is_ok()
        {
            return Ok(());
        }
        // Chrome is started directly with the link as its one argument (no shell, so & and ? in links are safe)
        if matches!(browser.as_deref(), Some("chrome") | Some("steam")) && !low.starts_with("mailto:") {
            if let Some(exe) = chrome_exe() {
                if std::process::Command::new(exe).arg(u).spawn().is_ok() {
                    return Ok(());
                }
            }
        }
    }
    #[cfg(not(windows))]
    let _ = browser;
    match app.opener().open_url(u, None::<&str>) {
        Ok(()) => Ok(()),
        Err(e) => {
            // Fallback: hand the link to Windows' own "open this link" handler (no shell, so & and ? in links are safe)
            #[cfg(windows)]
            {
                if std::process::Command::new("rundll32")
                    .args(["url.dll,FileProtocolHandler", u])
                    .spawn()
                    .is_ok()
                {
                    return Ok(());
                }
            }
            Err(e.to_string())
        }
    }
}

/* ---------- Wishlist: read a store page's price in a hidden window ---------- */

// The scanner lives in src/scan.js (with the app, so the Vercel build can serve it at /scan.js)
const SCAN_JS: &str = include_str!("../../../src/scan.js");
static SCAN_N: AtomicU64 = AtomicU64::new(0);
static SCAN_LOCK: Mutex<()> = Mutex::new(());

/// Opens `url` in a hidden window on this computer (so the store sees a normal browser on your own
/// internet connection), lets scan.js read the price(s), and returns what it found as JSON text.
/// One page at a time; gives up after 90 seconds.
#[tauri::command]
async fn wish_scan(app: AppHandle, url: String, visible: Option<bool>, script: Option<String>) -> Result<String, String> {
    let shown = visible.unwrap_or(false);
    let u = url.trim().to_string();
    let parsed: tauri::Url = u.parse().map_err(|_| "Not a web address".to_string())?;
    if !(parsed.scheme() == "https" || parsed.scheme() == "http") || u.len() > 2000 {
        return Err("Only web pages".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let _one_at_a_time = SCAN_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let (tx, rx) = mpsc::channel::<String>();
        let tx = Mutex::new(Some(tx));
        let label = format!("wishscan{}", SCAN_N.fetch_add(1, Ordering::Relaxed));
        // Tally passes the newest scanner from its website (so fixes don't need a reinstall); the built-in copy is the fallback
        let body = match script {
            Some(s) if s.len() > 500 && s.len() < 400_000 && s.contains("__tallyScan") => s,
            _ => SCAN_JS.to_string(),
        };
        let init = format!("window.__TALLY_SCAN_AUTO = 1;\n{}", body);
        let w = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(parsed))
            .title("Tally price check")
            // Normally hidden. Some stores treat a hidden page as a robot, so the Wishlist can ask for a real,
            // painted window instead: placed far off the screen, never focused, not on the taskbar.
            .visible(shown)
            .position(if shown { -32000.0 } else { 0.0 }, if shown { -32000.0 } else { 0.0 })
            .skip_taskbar(true)
            .focused(false)
            .inner_size(1280.0, 900.0)
            .initialization_script(init.as_str())
            .on_navigation(move |nav| {
                if nav.host_str() == Some("tally-scan.invalid") {
                    let d = nav
                        .query_pairs()
                        .find(|(k, _)| k == "d")
                        .map(|(_, v)| v.into_owned())
                        .unwrap_or_default();
                    if let Some(t) = tx.lock().unwrap_or_else(|e| e.into_inner()).take() {
                        let _ = t.send(d);
                    }
                    return false;
                }
                true
            })
            .build()
            .map_err(|e| e.to_string())?;
        let res = rx.recv_timeout(Duration::from_secs(90));
        let _ = w.destroy();
        Ok(match res {
            Ok(d) if !d.is_empty() => d,
            _ => r#"{"ok":false,"error":"timeout"}"#.to_string(),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Opens a store page in a normal window (same browser data as the hidden checks) so you can get past a
/// "continue shopping" or robot check yourself, or sign in. Returns when you close the window.
#[tauri::command]
async fn wish_show(app: AppHandle, url: String) -> Result<(), String> {
    let u = url.trim().to_string();
    let parsed: tauri::Url = u.parse().map_err(|_| "Not a web address".to_string())?;
    if parsed.scheme() != "https" || u.len() > 2000 {
        return Err("Only web pages".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let (tx, rx) = mpsc::channel::<()>();
        let label = format!("wishshow{}", SCAN_N.fetch_add(1, Ordering::Relaxed));
        let w = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(parsed))
            .title("Tally: clear the store's check, then close this window")
            .inner_size(1100.0, 800.0)
            .center()
            .focused(true)
            .build()
            .map_err(|e| e.to_string())?;
        let tx = Mutex::new(Some(tx));
        w.on_window_event(move |e| {
            if let WindowEvent::Destroyed = e {
                if let Some(t) = tx.lock().unwrap_or_else(|e| e.into_inner()).take() {
                    let _ = t.send(());
                }
            }
        });
        let _ = rx.recv_timeout(Duration::from_secs(1800));
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

/* ---------- Notes sent from Jot (jot-app/): one small file each in jot-inbox, in this program's own folder ---------- */

fn jot_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("jot-inbox"))
}
fn is_jot_name(n: &str) -> bool {
    n.len() <= 80 && n.strip_suffix(".json").map_or(false, |s| !s.is_empty() && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'))
}
fn jot_names(app: &AppHandle) -> Vec<String> {
    let Some(rd) = jot_dir(app).and_then(|d| fs::read_dir(d).ok()) else { return vec![] };
    let mut v: Vec<String> = rd.filter_map(|e| e.ok()?.file_name().into_string().ok()).filter(|n| is_jot_name(n)).collect();
    v.sort();
    v
}

/// What's waiting: [[file name, its text], ...]. The page makes the tasks (window.tallyJot).
#[tauri::command]
fn jot_list(app: AppHandle) -> Vec<(String, String)> {
    let Some(d) = jot_dir(&app) else { return vec![] };
    jot_names(&app)
        .into_iter()
        .filter(|n| fs::metadata(d.join(n)).map_or(false, |m| m.len() < 1_000_000))
        .filter_map(|n| fs::read_to_string(d.join(&n)).ok().map(|t| (n, t)))
        .collect()
}

/// The tasks are saved in Tally: the file goes, which tells Jot the note has moved over
#[tauri::command]
fn jot_done(app: AppHandle, name: String) -> Result<(), String> {
    if !is_jot_name(&name) {
        return Err("Not a note from Jot".into());
    }
    fs::remove_file(jot_dir(&app).ok_or("No folder")?.join(name)).map_err(|e| e.to_string())
}

/* ---------- Files dragged out of Tally into an email, WhatsApp, a folder… ----------
   Other programs want real files, so the page first hands over a copy (drag_put), then Windows' own drag starts with it (drag_out).
   The copies are in drag-out/<file id>/ in this program's own folder. They go after an hour (WhatsApp may read one only when you
   press send) and when Tally starts. */

const DRAG_KEEP: Duration = Duration::from_secs(3600);

fn drag_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("drag-out"))
}
fn is_drag_key(k: &str) -> bool {
    !k.is_empty() && k.len() <= 80 && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
/// Removes the copies older than `keep` (by when they were handed over)
fn drop_drag_copies(base: PathBuf, keep: Duration) {
    let Ok(rd) = fs::read_dir(&base) else { return };
    for d in rd.filter_map(|e| e.ok()).map(|e| e.path()) {
        let newest = fs::read_dir(&d).ok().and_then(|f| f.filter_map(|e| e.ok()?.metadata().ok()?.modified().ok()).max());
        if newest.map_or(true, |t| t.elapsed().map_or(false, |age| age >= keep)) {
            let _ = fs::remove_dir_all(&d);
        }
    }
}

#[tauri::command]
async fn drag_put(app: AppHandle, key: String, name: String, data: String) -> Result<(), String> {
    if !is_drag_key(&key) {
        return Err("Not a file from Tally".into());
    }
    let bytes = unb64(&data).ok_or("The file came through broken")?;
    let d = drag_dir(&app)?.join(key);
    let _ = fs::remove_dir_all(&d); // an older copy, maybe under another name
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    fs::write(d.join(clean_name(&name)), bytes).map_err(|e| e.to_string())
}

/// Starts the drag with the files handed over as `keys`; comes back when it's over.
/// false: the mouse button was already up (a big file took a while), so nothing was dragged.
#[tauri::command]
async fn drag_out(window: tauri::WebviewWindow, keys: Vec<String>) -> Result<bool, String> {
    let base = drag_dir(window.app_handle())?;
    let mut files: Vec<PathBuf> = vec![];
    for k in &keys {
        if !is_drag_key(k) {
            return Err("Not a file from Tally".into());
        }
        let f = fs::read_dir(base.join(k)).ok().and_then(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path()).find(|p| p.is_file()));
        files.push(f.ok_or("The file is gone")?);
    }
    if files.is_empty() {
        return Err("No files".into());
    }
    start_drag(window, files).await
}

#[cfg(windows)]
async fn start_drag(window: tauri::WebviewWindow, files: Vec<PathBuf>) -> Result<bool, String> {
    #[link(name = "user32")]
    extern "system" {
        fn GetAsyncKeyState(key: i32) -> i16;
    }
    let (tx, rx) = mpsc::channel::<Result<bool, String>>();
    let w = window.clone();
    window
        .run_on_main_thread(move || {
            // either button: a left-handed mouse has them swapped
            let held = unsafe { GetAsyncKeyState(1) < 0 || GetAsyncKeyState(2) < 0 };
            let r = if held {
                let icon = drag::Image::Raw(include_bytes!("../icons/32x32.png").to_vec());
                drag::start_drag(&w, drag::DragItem::Files(files), icon, |_, _| {}, drag::Options::default())
                    .map(|_| true)
                    .map_err(|e| e.to_string())
            } else {
                Ok(false)
            };
            let _ = tx.send(r);
        })
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or_else(|e| Err(e.to_string())))
        .await
        .map_err(|e| e.to_string())?
}
#[cfg(not(windows))]
async fn start_drag(_window: tauri::WebviewWindow, _files: Vec<PathBuf>) -> Result<bool, String> {
    Err("Only on Windows".into())
}

/* ---------- Updates: a newer signed version from GitHub (releases/download/windows/latest.json) ---------- */

/// A downloaded update waiting to be installed: installed when the window goes to the tray, or on Restart in Tally
static PENDING: Mutex<Option<(Update, Vec<u8>)>> = Mutex::new(None);

/// Marks that the next start (right after an update) should stay in the tray, like before the update
fn hidden_flag(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("start-hidden-once"))
}

fn window_visible(app: &AppHandle) -> bool {
    app.get_webview_window("main").and_then(|w| w.is_visible().ok()).unwrap_or(false)
}

/// Runs the downloaded installer (quietly) and quits; the installer starts Tally again when it's done
fn install_now(app: &AppHandle, stay_hidden: bool) -> bool {
    let Some((upd, bytes)) = PENDING.lock().ok().and_then(|mut p| p.take()) else { return false };
    if stay_hidden {
        if let Some(f) = hidden_flag(app) {
            let _ = fs::create_dir_all(f.parent().unwrap_or(&f));
            let _ = fs::write(&f, "1");
        }
    }
    match upd.install(bytes) {
        Ok(()) => true, // on Windows this doesn't come back: the program quits for the installer
        Err(_) => {
            if let Some(f) = hidden_flag(app) {
                let _ = fs::remove_file(f);
            }
            false
        }
    }
}

/// Looks for a newer version and downloads it. Some(version) when one is ready to install.
async fn check_update(app: &AppHandle) -> Result<Option<String>, String> {
    let waiting = PENDING.lock().ok().and_then(|p| p.as_ref().map(|(u, _)| u.version.clone()));
    if waiting.is_some() {
        return Ok(waiting);
    }
    let Some(upd) = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())? else { return Ok(None) };
    let bytes = upd.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?; // checked against the signature
    let v = upd.version.clone();
    *PENDING.lock().map_err(|e| e.to_string())? = Some((upd, bytes));
    Ok(Some(v))
}

/// Downloaded: install now if Tally is in the tray, otherwise offer "Restart to update" in Tally
fn update_ready(app: &AppHandle, version: &str) {
    if !window_visible(app) {
        install_now(app, true);
    } else if let Some(w) = app.get_webview_window("main") {
        let v = version.replace(|c: char| !(c.is_ascii_alphanumeric() || c == '.' || c == '-'), "");
        let _ = w.eval(&format!("window.tallyUpdateReady && window.tallyUpdateReady('{v}')"));
    }
}

/// Tally's Restart button: install the downloaded update now and come back with the window open
#[tauri::command]
fn install_update(app: AppHandle) -> Result<(), String> {
    if install_now(&app, false) { Ok(()) } else { Err("No update is ready".into()) }
}

/// This program's version (1.0.<build number>), shown in Settings
#[tauri::command]
fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

/* ---------- The window: no Windows title bar, so Tally's page draws its own and uses these ---------- */

/// Tells the page this program has no title bar, so it should draw its own (older programs don't have this command)
#[tauri::command]
fn window_frame() -> &'static str {
    "own"
}

#[tauri::command]
fn win_min(window: tauri::WebviewWindow) {
    let _ = window.minimize();
}

/// Maximize, or back to normal size if it already is. Returns whether it's maximized now.
#[tauri::command]
fn win_max(window: tauri::WebviewWindow) -> bool {
    let m = window.is_maximized().unwrap_or(false);
    let _ = if m { window.unmaximize() } else { window.maximize() };
    !m
}

/// Full screen on or off (`on` missing: switch). Returns whether it's full screen now.
#[tauri::command]
fn win_full(window: tauri::WebviewWindow, on: Option<bool>) -> bool {
    let want = on.unwrap_or(!window.is_fullscreen().unwrap_or(false));
    let _ = window.set_fullscreen(want);
    window.is_fullscreen().unwrap_or(want)
}

/// The page's X button: same as the old title bar's X (asks to close, which hides Tally to the tray)
#[tauri::command]
fn win_close(window: tauri::WebviewWindow) {
    let _ = window.close();
}

/// Zoom: the page asks for a size (Ctrl + mouse wheel, Ctrl + / Ctrl - / Ctrl 0); 1.0 is normal. Returns what was set
#[tauri::command]
fn win_zoom(window: tauri::WebviewWindow, scale: f64) -> f64 {
    let s = if scale.is_finite() { scale.clamp(0.5, 2.5) } else { 1.0 };
    let _ = window.set_zoom(s);
    s
}

fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn quick_add(app: &AppHandle) {
    show(app);
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.eval("window.tallyQuickAdd && window.tallyQuickAdd()");
    }
}

fn main() {
    tauri::Builder::default()
        // opening Tally again brings up the one that's already running
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show(app)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--hidden"])))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        quick_add(app);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![save_backup, save_download, backup_folder, open_backup_folder, notify, open_link, wish_scan, wish_show, list_backups, read_backup, install_update, app_version, window_frame, win_min, win_max, win_full, win_close, win_zoom, jot_list, jot_done, drag_put, drag_out])
        .setup(|app| {
            let handle = app.handle().clone();
            if let Ok(d) = handle.path().app_local_data_dir() {
                drop_pdf_copies(d.join("pdf-edit"));
            }
            // Copies of files dragged out: none left from before, then each goes after an hour
            if let Ok(d) = drag_dir(&handle) {
                drop_drag_copies(d.clone(), Duration::ZERO);
                tauri::async_runtime::spawn(async move {
                    loop {
                        tokio::time::sleep(Duration::from_secs(600)).await;
                        drop_drag_copies(d.clone(), DRAG_KEEP);
                    }
                });
            }

            // Start with Windows: switched on the first time the program runs (the tray menu turns it off)
            let auto = app.autolaunch();
            if let Ok(dir) = app.path().app_data_dir() {
                let flag = dir.join("autostart-set");
                if !flag.exists() {
                    let _ = auto.enable();
                    let _ = fs::create_dir_all(&dir);
                    let _ = fs::write(&flag, "1");
                }
            }

            // Started by Windows (or again right after an update made in the tray): stay in the tray. Opened by you: show the window.
            let after_update = hidden_flag(&handle).map(|f| f.exists() && fs::remove_file(&f).is_ok()).unwrap_or(false);
            // Tally starts maximized (also set in tauri.conf.json); after that it keeps whatever size you give it
            if let Some(w) = handle.get_webview_window("main") {
                let _ = w.maximize();
            }
            if !std::env::args().any(|a| a == "--hidden") && !after_update {
                show(&handle);
            }

            // Updates: a first look 2 minutes after starting, then every 6 hours
            let up = handle.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(120)).await;
                loop {
                    if let Ok(Some(v)) = check_update(&up).await {
                        update_ready(&up, &v);
                    }
                    tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
                }
            });

            // Notes sent from Jot: looked for every 2 seconds, also while Tally is in the tray
            let jot = handle.clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    tokio::time::sleep(Duration::from_secs(2)).await;
                    if !jot_names(&jot).is_empty() {
                        if let Some(w) = jot.get_webview_window("main") {
                            let _ = w.eval("window.tallyJot && window.tallyJot()");
                        }
                    }
                }
            });

            // Ctrl+Alt+T from anywhere
            let _ = app
                .global_shortcut()
                .register(Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyT));

            // Tray icon and its menu
            let open_i = MenuItem::with_id(app, "open", "Open Tally", true, None::<&str>)?;
            let add_i = MenuItem::with_id(app, "add", "Add a task (Ctrl+Alt+T)", true, None::<&str>)?;
            let auto_i = CheckMenuItem::with_id(app, "auto", "Start with Windows", true, auto.is_enabled().unwrap_or(false), None::<&str>)?;
            let upd_i = MenuItem::with_id(app, "update", format!("Check for updates (version {})", app.package_info().version), true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit Tally", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_i, &add_i, &auto_i, &upd_i, &sep, &quit_i])?;
            let auto_c = auto_i.clone();
            TrayIconBuilder::with_id("tally")
                .icon(app.default_window_icon().cloned().expect("app icon"))
                .tooltip("Tally")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, e| match e.id.as_ref() {
                    "open" => show(app),
                    "add" => quick_add(app),
                    "auto" => {
                        let a = app.autolaunch();
                        let on = a.is_enabled().unwrap_or(false);
                        let _ = if on { a.disable() } else { a.enable() };
                        let _ = auto_c.set_checked(a.is_enabled().unwrap_or(!on));
                    }
                    "update" => {
                        let a = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let r = check_update(&a).await;
                            let (title, body) = match &r {
                                Ok(Some(v)) => (format!("Tally {v} is ready"), "Tally restarts to update when you close its window, or click Restart in Tally.".to_string()),
                                Ok(None) => ("Tally is up to date".to_string(), format!("Version {}", a.package_info().version)),
                                Err(e) => ("Couldn't check for updates".to_string(), e.chars().take(120).collect()),
                            };
                            let _ = a.notification().builder().title(title).body(body).show();
                            if let Ok(Some(v)) = r {
                                update_ready(&a, &v); // in the tray: installs now; window open: offers Restart in Tally
                            }
                        });
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        show(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        // Closing the window keeps Tally running in the tray (Quit is in the tray menu)
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                if w.label() != "main" {
                    return; // Wishlist windows really close
                }
                api.prevent_close();
                let _ = w.hide();
                // An update was waiting for you to be done: install it now, and start again in the tray
                install_now(w.app_handle(), true);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Tally");
}

