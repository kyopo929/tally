// Jot for Windows: sticky notes for quick thoughts. Ctrl+Alt+N anywhere opens an empty note, ready to type.
// Every note is its own small window (www/note.html). One empty note is always kept ready but hidden, so the hotkey is instant.
// Notes are kept on this computer only (store.rs). Send to Tally leaves a small file in Tally's folder; Tally for Windows
// takes it (window.tallyJot in src/app.js), and the note goes once Tally has it.
// Updates itself like Tally: checks GitHub for a newer signed version, downloads it, and offers a restart.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod store;

use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Mutex,
    },
    time::Duration,
};
use store::{free_place, now, Note, Rect, Store, Task, COLORS};
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    window::Color,
    AppHandle, LogicalSize, Manager, PhysicalPosition, RunEvent, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, Wry,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_updater::{Update, UpdaterExt};

const W: f64 = 260.0;
const H: f64 = 220.0;
const WELCOME: &str = "Welcome to Jot\n\nCtrl+Alt+N from anywhere: new note\nCtrl+Alt+H: hide or show them all\n\nJust type, it saves itself. Drag the top strip to move a note.";

#[derive(Default)]
struct Jot {
    store: Mutex<Store>,
    dirty: AtomicBool,
    /// The hidden empty note kept ready for the hotkey, and whether its page has loaded
    spare: Mutex<Option<(String, bool)>>,
    /// An empty note on the screen, not typed in yet (never saved)
    blank: Mutex<Option<String>>,
    /// The hotkey was pressed before the spare had loaded: show it as soon as it has
    wanted: AtomicBool,
    hidden: AtomicBool,
    update: Mutex<Option<(Update, Vec<u8>)>>,
    told: Mutex<String>,
    count: AtomicU64,
    upd_item: Mutex<Option<MenuItem<Wry>>>,
}

fn st(app: &AppHandle) -> tauri::State<'_, Jot> {
    app.state::<Jot>()
}
/// A lock that carries on even if some other thread failed while holding it
fn lk<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}
fn folder(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok()
}
/// Tally for Windows' own folder; its jot-inbox is where notes are handed over
fn tally_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().data_dir().ok().map(|d| d.join("app.tally.desktop"))
}
fn changed(app: &AppHandle) {
    st(app).dirty.store(true, Ordering::Relaxed);
}
/// Writes the notes to disk if anything changed
fn flush(app: &AppHandle) {
    let s = st(app);
    if !s.dirty.swap(false, Ordering::Relaxed) {
        return;
    }
    let copy = lk(&s.store).clone();
    if folder(app).map_or(true, |d| store::save(&d, &copy).is_err()) {
        s.dirty.store(true, Ordering::Relaxed); // tried again half a second later
    }
}
fn list_changed(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("list") {
        let _ = w.eval("window.jotRefresh && window.jotRefresh()");
    }
}
fn paper(c: &str) -> Color {
    match c {
        "pink" => Color(253, 220, 230, 255),
        "green" => Color(217, 242, 208, 255),
        "blue" => Color(211, 233, 252, 255),
        "violet" => Color(230, 221, 251, 255),
        "gray" => Color(232, 233, 236, 255),
        _ => Color(255, 242, 171, 255),
    }
}

/* ---------- Note windows (always made away from the main thread: on Windows making one there hangs) ---------- */

fn build(app: &AppHandle, n: &Note) -> Option<WebviewWindow> {
    if let Some(w) = app.get_webview_window(&n.id) {
        return Some(w);
    }
    WebviewWindowBuilder::new(app, &n.id, WebviewUrl::App("note.html".into()))
        .title("Jot")
        .decorations(false)
        .shadow(true)
        .resizable(true)
        .maximizable(false)
        .minimizable(false)
        .skip_taskbar(true)
        .always_on_top(n.top)
        .visible(false)
        .focused(false)
        .background_color(paper(&n.color))
        .inner_size(n.w, n.h)
        .min_inner_size(190.0, 120.0)
        .build()
        .ok()
}

fn screens(app: &AppHandle) -> Vec<Rect> {
    app.available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|m| {
            let a = m.work_area();
            Rect { x: a.position.x, y: a.position.y, w: a.size.width as i32, h: a.size.height as i32 }
        })
        .collect()
}

/// The keyboard goes to this note. A window that has only just appeared can miss it, so it's checked and asked again.
fn focus(w: &WebviewWindow) {
    for _ in 0..12 {
        let _ = w.set_focus();
        std::thread::sleep(Duration::from_millis(30));
        if w.is_focused().unwrap_or(true) {
            break;
        }
    }
    let _ = w.eval("window.jotFocus && window.jotFocus()");
}

/// A free place on the screen the mouse is on (or the main one)
fn place(app: &AppHandle, but: &str, w: f64, h: f64) -> (i32, i32) {
    let mons = app.available_monitors().unwrap_or_default();
    let cur = app.cursor_position().ok();
    let on = |m: &&tauri::Monitor| {
        cur.map_or(false, |c| {
            let (p, s) = (m.position(), m.size());
            c.x >= p.x as f64 && c.y >= p.y as f64 && c.x < p.x as f64 + s.width as f64 && c.y < p.y as f64 + s.height as f64
        })
    };
    let Some(m) = mons.iter().find(on).cloned().or_else(|| app.primary_monitor().ok().flatten()).or_else(|| mons.first().cloned()) else { return (100, 100) };
    let (a, k) = (m.work_area(), m.scale_factor());
    let taken: Vec<Rect> = app
        .webview_windows()
        .iter()
        .filter(|(l, w)| l.starts_with("n-") && l.as_str() != but && w.is_visible().unwrap_or(false))
        .filter_map(|(_, w)| {
            let (p, s) = (w.outer_position().ok()?, w.outer_size().ok()?);
            Some(Rect { x: p.x, y: p.y, w: s.width as i32, h: s.height as i32 })
        })
        .collect();
    let scr = Rect { x: a.position.x, y: a.position.y, w: a.size.width as i32, h: a.size.height as i32 };
    free_place(scr, (w * k) as i32, (h * k) as i32, (16.0 * k) as i32, &taken)
}

/// Shows a saved note where it was; if that screen isn't there any more, somewhere it can be reached
fn open_note(app: &AppHandle, id: &str, with_focus: bool) {
    let Some(n) = lk(&st(app).store).get(id).cloned() else { return };
    let Some(w) = build(app, &n) else { return };
    if !w.is_visible().unwrap_or(false) {
        let k = w.scale_factor().unwrap_or(1.0);
        let r = Rect { x: n.x, y: n.y, w: (n.w * k) as i32, h: (n.h * k) as i32 };
        let (x, y) = if r.reachable(&screens(app)) { (n.x, n.y) } else { place(app, id, n.w, n.h) };
        let _ = w.set_position(PhysicalPosition::new(x, y));
        let _ = w.set_size(LogicalSize::new(n.w, n.h)); // after moving: the screen it's on decides the scaling
        let _ = w.show();
    }
    if with_focus {
        focus(&w);
    }
}

fn make_spare(app: &AppHandle) {
    let s = st(app);
    let id = format!("n-{:x}-{}", now(), s.count.fetch_add(1, Ordering::Relaxed));
    let (color, top) = { let q = lk(&s.store); (q.color.clone(), q.top) };
    {
        let mut sp = lk(&s.spare);
        if sp.is_some() {
            return;
        }
        *sp = Some((id.clone(), false));
    }
    if build(app, &Note { id, color, top, w: W, h: H, ..Default::default() }).is_none() {
        *lk(&s.spare) = None;
    }
}

/// The hotkey: an empty note on the screen, with the cursor in it
fn new_note(app: &AppHandle) {
    let s = st(app);
    // Already an empty one: go to it instead of piling them up
    let blank = lk(&s.blank).clone();
    if let Some(w) = blank.and_then(|b| app.get_webview_window(&b)) {
        let _ = w.show();
        focus(&w);
        return;
    }
    let ready = {
        let mut sp = lk(&s.spare);
        match sp.take() {
            Some((id, true)) => Some(id),
            other => {
                *sp = other;
                None
            }
        }
    };
    let Some(id) = ready else {
        s.wanted.store(true, Ordering::Relaxed); // shown by note_ready
        make_spare(app);
        return;
    };
    *lk(&s.blank) = Some(id.clone());
    if let Some(w) = app.get_webview_window(&id) {
        let top = lk(&s.store).top;
        let (x, y) = place(app, &id, W, H);
        let _ = w.set_always_on_top(top);
        let _ = w.set_position(PhysicalPosition::new(x, y));
        let _ = w.set_size(LogicalSize::new(W, H));
        let _ = w.show();
        focus(&w);
    }
    make_spare(app);
}

fn away<F: FnOnce(&AppHandle) + Send + 'static>(app: &AppHandle, f: F) {
    let a = app.clone();
    std::thread::spawn(move || f(&a));
}

fn show_all(app: &AppHandle) {
    st(app).hidden.store(false, Ordering::Relaxed);
    let all: Vec<(String, bool)> = lk(&st(app).store).on_screen().map(|n| (n.id.clone(), n.top)).collect();
    for (id, top) in &all {
        open_note(app, id, false);
        // Brings one that isn't pinned in front of the other windows, without taking the keyboard
        if let (false, Some(w)) = (*top, app.get_webview_window(id)) {
            let _ = w.set_always_on_top(true);
            let _ = w.set_always_on_top(false);
        }
    }
}
fn hide_or_show(app: &AppHandle) {
    let s = st(app);
    if s.hidden.load(Ordering::Relaxed) {
        return show_all(app);
    }
    s.hidden.store(true, Ordering::Relaxed);
    let ids: Vec<String> = lk(&s.store).on_screen().map(|n| n.id.clone()).collect();
    for w in ids.iter().filter_map(|i| app.get_webview_window(i)) {
        let _ = w.hide();
    }
}
fn open_list(app: &AppHandle) {
    let w = app.get_webview_window("list").or_else(|| {
        WebviewWindowBuilder::new(app, "list", WebviewUrl::App("list.html".into()))
            .title("Jot: all notes")
            .inner_size(420.0, 600.0)
            .min_inner_size(320.0, 320.0)
            .center()
            .build()
            .ok()
    });
    if let Some(w) = w {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/* ---------- What the pages may ask for ---------- */

#[derive(serde::Serialize)]
struct NoteView {
    note: Note,
    colors: [&'static str; 6],
}

/// A note's page has loaded: what it should show
#[tauri::command]
async fn note_get(app: AppHandle, window: WebviewWindow) -> NoteView {
    let id = window.label().to_string();
    let q = lk(&st(&app).store).clone();
    let note = q.get(&id).cloned().unwrap_or(Note { id, color: q.color.clone(), top: q.top, ..Default::default() });
    NoteView { note, colors: COLORS }
}

/// ...and it's ready to be typed in
#[tauri::command]
async fn note_ready(app: AppHandle, window: WebviewWindow) {
    let s = st(&app);
    let mine = {
        let mut sp = lk(&s.spare);
        match sp.as_mut() {
            Some((id, ready)) if id == window.label() => {
                *ready = true;
                true
            }
            _ => false,
        }
    };
    if mine && s.wanted.swap(false, Ordering::Relaxed) {
        new_note(&app);
    }
}

/// Every keystroke (not async, so they're taken in the order they were typed). Saved to disk within half a second.
#[tauri::command]
fn note_text(app: AppHandle, window: WebviewWindow, text: String) {
    let s = st(&app);
    let id = window.label().to_string();
    {
        let mut q = lk(&s.store);
        if let Some(n) = q.get_mut(&id) {
            n.text = text;
            n.updated = now();
        } else if !text.trim().is_empty() {
            // The first words in an empty note: from now on it's a real one
            let p = window.outer_position().unwrap_or_default();
            let k = window.scale_factor().unwrap_or(1.0);
            let z = window.inner_size().map(|z| z.to_logical::<f64>(k)).unwrap_or(LogicalSize::new(W, H));
            let (color, top, t) = (q.color.clone(), q.top, now());
            q.notes.push(Note { id: id.clone(), text, color, top, x: p.x, y: p.y, w: z.width, h: z.height, created: t, updated: t, ..Default::default() });
            let mut b = lk(&s.blank);
            if b.as_deref() == Some(&id) {
                *b = None;
            }
        } else {
            return;
        }
    }
    changed(&app);
    list_changed(&app);
}

#[tauri::command]
async fn note_color(app: AppHandle, window: WebviewWindow, color: String) {
    if !COLORS.contains(&color.as_str()) {
        return;
    }
    {
        let s = st(&app);
        let mut q = lk(&s.store);
        q.color = color.clone();
        if let Some(n) = q.get_mut(window.label()) {
            n.color = color.clone();
        }
    }
    let _ = window.set_background_color(Some(paper(&color)));
    // The next new note has this color too
    let spare = lk(&st(&app).spare).as_ref().map(|x| x.0.clone());
    if let Some(w) = spare.and_then(|i| app.get_webview_window(&i)) {
        let _ = w.set_background_color(Some(paper(&color)));
        let _ = w.eval(&format!("window.jotColor && window.jotColor('{color}')"));
    }
    changed(&app);
    list_changed(&app);
}

#[tauri::command]
async fn note_top(app: AppHandle, window: WebviewWindow, on: bool) {
    let _ = window.set_always_on_top(on);
    {
        let s = st(&app);
        let mut q = lk(&s.store);
        q.top = on;
        if let Some(n) = q.get_mut(window.label()) {
            n.top = on;
        }
    }
    let spare = lk(&st(&app).spare).as_ref().map(|x| x.0.clone());
    if let Some(w) = spare.and_then(|i| app.get_webview_window(&i)) {
        let _ = w.eval(&format!("window.jotTop && window.jotTop({on})"));
    }
    changed(&app);
}

#[tauri::command]
async fn note_new(app: AppHandle) {
    new_note(&app);
}

/// Done with a note: it goes to Deleted for 30 days. An empty one just goes.
#[tauri::command]
async fn note_close(app: AppHandle, window: WebviewWindow) {
    let id = window.label().to_string();
    take_down(&app, &id, false);
}

fn take_down(app: &AppHandle, id: &str, in_tally: bool) {
    let s = st(app);
    {
        let mut q = lk(&s.store);
        if q.get(id).map_or(false, |n| n.text.trim().is_empty()) {
            q.notes.retain(|n| n.id != id);
        } else if let Some(n) = q.get_mut(id) {
            n.gone = Some(now());
            n.in_tally = in_tally || n.sent.is_some(); // closed while waiting: Tally still gets it
            n.sent = None;
        }
        let mut b = lk(&s.blank);
        if b.as_deref() == Some(id) {
            *b = None;
        }
    }
    if let Some(w) = app.get_webview_window(id) {
        let _ = w.destroy();
    }
    changed(app);
    flush(app);
    list_changed(app);
}

#[tauri::command]
async fn note_send(app: AppHandle, window: WebviewWindow, tasks: Vec<Task>) -> Result<(), String> {
    let id = window.label().to_string();
    let tasks: Vec<Task> = tasks.into_iter().filter(|t| !t.title.trim().is_empty()).take(100).collect();
    if tasks.is_empty() {
        return Err("Nothing to send yet".into());
    }
    let dir = tally_dir(&app).filter(|d| d.is_dir()).ok_or("Tally for Windows isn't installed on this computer")?;
    let s = st(&app);
    let mut q = lk(&s.store);
    let n = q.get_mut(&id).ok_or("Nothing to send yet")?;
    if n.sent.is_some() {
        return Ok(()); // a double click
    }
    n.sent = Some(store::hand_over(&dir.join("jot-inbox"), &id, &tasks).map_err(|e| format!("Couldn't reach Tally: {e}"))?);
    drop(q);
    changed(&app);
    Ok(())
}

/// Takes a note back before Tally has it
#[tauri::command]
async fn note_unsend(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let s = st(&app);
    let mut q = lk(&s.store);
    let Some(n) = q.get_mut(window.label()) else { return Ok(()) };
    if let (Some(f), Some(d)) = (n.sent.clone(), tally_dir(&app)) {
        std::fs::remove_file(d.join("jot-inbox").join(f)).map_err(|_| "Tally already has it")?;
        n.sent = None;
    }
    drop(q);
    changed(&app);
    Ok(())
}

/// Tally deletes the file once the tasks are saved: the note has moved over
fn watch_tally(app: &AppHandle) {
    let Some(d) = tally_dir(app).map(|d| d.join("jot-inbox")) else { return };
    let waiting: Vec<(String, String)> = lk(&st(app).store).on_screen().filter_map(|n| Some((n.id.clone(), n.sent.clone()?))).collect();
    for (id, f) in waiting {
        if matches!(d.join(f).try_exists(), Ok(false)) {
            // Still the one we saw waiting? (Take back may have been clicked just now)
            if lk(&st(app).store).get(&id).map_or(true, |n| n.sent.is_none()) {
                continue;
            }
            if let Some(w) = app.get_webview_window(&id) {
                let _ = w.eval("window.jotTaken && window.jotTaken()");
            }
            std::thread::sleep(Duration::from_millis(1100)); // long enough to read "In Tally"
            take_down(app, &id, true);
        }
    }
}

#[derive(serde::Serialize)]
struct ListView {
    notes: Vec<Note>,
    version: String,
    update: Option<String>,
}
#[tauri::command]
async fn list_get(app: AppHandle) -> ListView {
    let s = st(&app);
    let update = lk(&s.update).as_ref().map(|u| u.0.version.clone());
    let notes = lk(&s.store).notes.clone();
    ListView { notes, version: app.package_info().version.to_string(), update }
}
/// Ctrl+F in a note: search all of them
#[tauri::command]
async fn list_show(app: AppHandle) {
    open_list(&app);
}
/// From the list: go to a note, bringing it back first if it was deleted
#[tauri::command]
async fn list_open(app: AppHandle, id: String) {
    {
        let s = st(&app);
        let mut q = lk(&s.store);
        let Some(n) = q.get_mut(&id) else { return };
        if n.gone.take().is_some() {
            n.in_tally = false;
            changed(&app);
        }
    }
    open_note(&app, &id, true);
    list_changed(&app);
}

/* ---------- Updates: a newer signed version from GitHub (releases/download/jot/latest.json) ---------- */

async fn check_update(app: &AppHandle) -> Result<Option<String>, String> {
    let s = st(app);
    let have = lk(&s.update).as_ref().map(|u| u.0.version.clone());
    if have.is_some() {
        return Ok(have);
    }
    let Some(u) = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())? else { return Ok(None) };
    let bytes = u.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?; // checked against the signature
    let v = u.version.clone();
    *lk(&s.update) = Some((u, bytes));
    if let Some(i) = lk(&s.upd_item).as_ref() {
        let _ = i.set_text(format!("Restart to update to {v}"));
    }
    list_changed(app);
    Ok(Some(v))
}
fn say(app: &AppHandle, title: &str, body: &str) {
    let _ = app.notification().builder().title(title).body(body).show();
}
fn tell_update(app: &AppHandle, v: &str) {
    let s = st(app);
    let mut told = lk(&s.told);
    if *told != v {
        *told = v.to_string();
        say(app, &format!("Jot {v} is ready"), "Right-click Jot next to the clock and choose Restart to update. Your notes stay.");
    }
}
/// Runs the downloaded installer (quietly) and quits; the installer starts Jot again, notes and all
#[tauri::command]
async fn update_now(app: AppHandle) -> Result<(), String> {
    flush(&app);
    let u = lk(&st(&app).update).take();
    let Some((u, bytes)) = u else { return Err("No update is ready".into()) };
    u.install(bytes).map_err(|e| e.to_string())
}

fn main() {
    let key_new = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN);
    let key_hide = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyH);
    tauri::Builder::default()
        // Opening Jot when it's already running: your notes to the front
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| away(app, show_all)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, k, e| {
                    if e.state() == ShortcutState::Pressed {
                        if *k == key_new {
                            away(app, new_note);
                        } else {
                            away(app, hide_or_show);
                        }
                    }
                })
                .build(),
        )
        .manage(Jot::default())
        .invoke_handler(tauri::generate_handler![note_get, note_ready, note_text, note_color, note_top, note_new, note_close, note_send, note_unsend, list_get, list_open, list_show, update_now])
        .setup(move |app| {
            let h = app.handle().clone();
            let first = folder(&h).map_or(false, |d| !d.join("notes.json").exists() && !d.join("notes.bak.json").exists());
            {
                let mut q = folder(&h).map(|d| store::load(&d)).unwrap_or_default();
                let mut touched = q.purge(now());
                if first && q.notes.is_empty() {
                    let t = now();
                    q.notes.push(Note { id: format!("n-{t:x}-w"), text: WELCOME.into(), color: "yellow".into(), top: true, x: i32::MIN / 2, w: 300.0, h: 250.0, created: t, updated: t, ..Default::default() });
                    touched = true;
                }
                *lk(&st(&h).store) = q;
                st(&h).dirty.store(touched, Ordering::Relaxed);
            }

            // Start with Windows: switched on the first time the program runs (the tray menu turns it off)
            let auto = app.autolaunch();
            if let Some(dir) = folder(&h) {
                let flag = dir.join("autostart-set");
                if !flag.exists() {
                    let _ = auto.enable();
                    let _ = std::fs::create_dir_all(&dir);
                    let _ = std::fs::write(&flag, "1");
                }
            }

            away(&h, |a| {
                show_all(a);
                make_spare(a);
            });

            // Twice a second: write changes to disk, and see whether Tally has taken what was sent
            let t = h.clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_millis(500));
                flush(&t);
                watch_tally(&t);
            });

            // Updates: a first look a minute after starting, then every 6 hours
            let up = h.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(60)).await;
                loop {
                    if let Ok(Some(v)) = check_update(&up).await {
                        tell_update(&up, &v);
                    }
                    tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
                }
            });

            let keys = app.global_shortcut();
            let taken: Vec<&str> = [(key_new, "Ctrl+Alt+N"), (key_hide, "Ctrl+Alt+H")].into_iter().filter(|(k, _)| keys.register(*k).is_err()).map(|(_, n)| n).collect();
            if !taken.is_empty() {
                say(&h, &format!("{} is used by another program", taken.join(" and ")), "Click Jot next to the clock instead.");
            }

            // Tray icon and its menu
            let new_i = MenuItem::with_id(app, "new", "New note (Ctrl+Alt+N)", true, None::<&str>)?;
            let hide_i = MenuItem::with_id(app, "hide", "Hide or show notes (Ctrl+Alt+H)", true, None::<&str>)?;
            let list_i = MenuItem::with_id(app, "list", "All notes and deleted", true, None::<&str>)?;
            let auto_i = CheckMenuItem::with_id(app, "auto", "Start with Windows", true, auto.is_enabled().unwrap_or(false), None::<&str>)?;
            let upd_i = MenuItem::with_id(app, "update", format!("Check for updates (version {})", app.package_info().version), true, None::<&str>)?;
            let (s1, s2) = (PredefinedMenuItem::separator(app)?, PredefinedMenuItem::separator(app)?);
            let quit_i = MenuItem::with_id(app, "quit", "Quit Jot", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&new_i, &hide_i, &list_i, &s1, &auto_i, &upd_i, &s2, &quit_i])?;
            *lk(&st(&h).upd_item) = Some(upd_i.clone());
            TrayIconBuilder::with_id("jot")
                .icon(app.default_window_icon().cloned().expect("app icon"))
                .tooltip("Jot")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, e| match e.id.as_ref() {
                    "new" => away(app, new_note),
                    "hide" => away(app, hide_or_show),
                    "list" => away(app, open_list),
                    "auto" => {
                        let a = app.autolaunch();
                        let on = a.is_enabled().unwrap_or(false);
                        let _ = if on { a.disable() } else { a.enable() };
                        let _ = auto_i.set_checked(a.is_enabled().unwrap_or(!on));
                    }
                    "update" => {
                        let a = app.clone();
                        tauri::async_runtime::spawn(async move {
                            if lk(&st(&a).update).is_some() {
                                if let Err(e) = update_now(a.clone()).await {
                                    say(&a, "Couldn't install the update", &e);
                                }
                                return;
                            }
                            match check_update(&a).await {
                                Ok(Some(v)) => tell_update(&a, &v),
                                Ok(None) => say(&a, "Jot is up to date", &format!("Version {}", a.package_info().version)),
                                Err(e) => say(&a, "Couldn't check for updates", &e.chars().take(120).collect::<String>()),
                            }
                        });
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    // A click brings the notes to the front; with none, it opens a new one
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        away(tray.app_handle(), |a| {
                            let any = lk(&st(a).store).on_screen().next().is_some();
                            if any { show_all(a) } else { new_note(a) }
                        });
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|w, e| {
            if !w.label().starts_with("n-") {
                return;
            }
            let app = w.app_handle();
            match e {
                // Alt+F4 would lose a note by accident: only its own X takes it down
                WindowEvent::CloseRequested { api, .. } => api.prevent_close(),
                WindowEvent::Moved(p) if p.x > -30_000 && w.is_visible().unwrap_or(false) => {
                    if let Some(n) = lk(&st(app).store).get_mut(w.label()) {
                        (n.x, n.y) = (p.x, p.y);
                    } else {
                        return;
                    }
                    changed(app);
                }
                WindowEvent::Resized(z) if z.width > 0 && z.height > 0 && w.is_visible().unwrap_or(false) => {
                    let l = z.to_logical::<f64>(w.scale_factor().unwrap_or(1.0));
                    if let Some(n) = lk(&st(app).store).get_mut(w.label()) {
                        (n.w, n.h) = (l.width, l.height);
                    } else {
                        return;
                    }
                    changed(app);
                }
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("error while starting Jot")
        .run(|app, e| match e {
            RunEvent::Exit => flush(app),
            // Closing the list (or having no notes) doesn't quit: Jot lives next to the clock
            RunEvent::ExitRequested { api, code: None, .. } => api.prevent_exit(),
            _ => {}
        });
}
