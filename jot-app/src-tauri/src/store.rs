// The notes themselves: what's kept, saving to disk, and where a new note goes. No windows in here, so it can be tested alone.
use serde::{Deserialize, Serialize};
use std::{
    fs, io,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};

pub const KEEP_DELETED_MS: u64 = 30 * 86_400_000;
pub const COLORS: [&str; 6] = ["yellow", "pink", "green", "blue", "violet", "gray"];

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Note {
    pub id: String,
    pub text: String,
    pub color: String,
    /// Where it is on the desktop (real pixels) and how big (before Windows' display scaling)
    pub x: i32,
    pub y: i32,
    pub w: f64,
    pub h: f64,
    /// Stays above other windows
    pub top: bool,
    pub created: u64,
    pub updated: u64,
    /// When it was deleted (or moved to Tally); gone for good after 30 days
    pub gone: Option<u64>,
    /// Sent to Tally: the name of the hand-off file, until Tally has taken it
    pub sent: Option<String>,
    pub in_tally: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct Store {
    pub notes: Vec<Note>,
    /// What a new note looks like: the last color and pin you picked
    pub color: String,
    pub top: bool,
}
impl Default for Store {
    fn default() -> Self {
        Store { notes: vec![], color: "yellow".into(), top: true }
    }
}

pub fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

impl Store {
    pub fn get(&self, id: &str) -> Option<&Note> {
        self.notes.iter().find(|n| n.id == id)
    }
    pub fn get_mut(&mut self, id: &str) -> Option<&mut Note> {
        self.notes.iter_mut().find(|n| n.id == id)
    }
    pub fn on_screen(&self) -> impl Iterator<Item = &Note> {
        self.notes.iter().filter(|n| n.gone.is_none())
    }
    /// Deleted more than 30 days ago: really gone. Returns whether anything went.
    pub fn purge(&mut self, now: u64) -> bool {
        let n = self.notes.len();
        self.notes.retain(|x| x.gone.map_or(true, |g| now.saturating_sub(g) < KEEP_DELETED_MS));
        n != self.notes.len()
    }
}

/// Reads the notes. A damaged file is set aside (never overwritten) and the copy from the save before it is used.
pub fn load(dir: &Path) -> Store {
    let (main, bak) = (dir.join("notes.json"), dir.join("notes.bak.json"));
    let read = |p: &Path| fs::read_to_string(p).ok().and_then(|s| serde_json::from_str::<Store>(&s).ok());
    if let Some(s) = read(&main) {
        return s;
    }
    if main.exists() {
        let _ = fs::rename(&main, dir.join(format!("notes.damaged-{}.json", now())));
    }
    read(&bak).unwrap_or_default()
}

/// Written next to the old file first, then swapped in, so a power cut can't leave half a file
pub fn save(dir: &Path, s: &Store) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let (main, bak, tmp) = (dir.join("notes.json"), dir.join("notes.bak.json"), dir.join("notes.tmp"));
    let mut f = fs::File::create(&tmp)?;
    io::Write::write_all(&mut f, serde_json::to_string_pretty(s)?.as_bytes())?;
    f.sync_all()?;
    drop(f);
    if main.exists() {
        let _ = fs::copy(&main, &bak);
    }
    fs::rename(&tmp, &main)
}

#[derive(Clone, Copy, Debug)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}
impl Rect {
    fn hits(&self, o: &Rect) -> bool {
        self.x < o.x + o.w && o.x < self.x + self.w && self.y < o.y + o.h && o.y < self.y + self.h
    }
    /// Can its top strip (the part you drag) be reached on one of these screens?
    pub fn reachable(&self, screens: &[Rect]) -> bool {
        let p = Rect { x: self.x + self.w / 2 - 20, y: self.y + 4, w: 40, h: 16 };
        screens.iter().any(|s| s.x <= p.x && s.y <= p.y && p.x + p.w <= s.x + s.w && p.y + p.h <= s.y + s.h)
    }
}

/// Where a new note goes: the first free place from the top right of the screen, down, then the next column to the left.
/// No free place left: stepped down from the corner, so no note exactly covers another.
pub fn free_place(screen: Rect, w: i32, h: i32, gap: i32, taken: &[Rect]) -> (i32, i32) {
    let mut x = screen.x + screen.w - w - gap;
    while x >= screen.x + gap {
        let mut y = screen.y + gap;
        while y + h <= screen.y + screen.h - gap {
            let me = Rect { x, y, w, h };
            match taken.iter().filter(|t| t.hits(&me)).map(|t| t.y + t.h).max() {
                None => return (x, y),
                Some(bottom) => y = bottom.max(y) + gap,
            }
        }
        x -= w + gap;
    }
    let k = (taken.len() as i32 % 8) * 28;
    (screen.x + screen.w - w - gap - k, screen.y + gap + k)
}

/* ---------- Send to Tally: one small file per note in Tally's own folder. Tally takes it, then deletes it. ---------- */

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Task {
    pub title: String,
    #[serde(default)]
    pub notes: String,
}

pub fn hand_over(inbox: &Path, id: &str, tasks: &[Task]) -> io::Result<String> {
    fs::create_dir_all(inbox)?;
    let name = format!("{id}-{}.json", now());
    let tmp = inbox.join(format!("{name}.tmp"));
    fs::write(&tmp, serde_json::to_string(&serde_json::json!({ "v": 1, "tasks": tasks }))?)?;
    fs::rename(&tmp, inbox.join(&name))?;
    Ok(name)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn dir(n: &str) -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("jot-test-{n}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn note(id: &str, text: &str) -> Note {
        Note { id: id.into(), text: text.into(), ..Default::default() }
    }

    #[test]
    fn saves_and_reads_back() {
        let d = dir("save");
        let mut s = Store::default();
        s.notes.push(note("a", "초밥 🍣\nline two"));
        save(&d, &s).unwrap();
        assert_eq!(load(&d).notes, s.notes);
    }
    #[test]
    fn damaged_file_falls_back_and_is_kept() {
        let d = dir("damaged");
        let mut s = Store::default();
        s.notes.push(note("a", "one"));
        save(&d, &s).unwrap();
        save(&d, &s).unwrap();
        fs::write(d.join("notes.json"), "{\"notes\":[{").unwrap();
        assert_eq!(load(&d).notes.len(), 1);
        assert!(fs::read_dir(&d).unwrap().any(|e| e.unwrap().file_name().to_string_lossy().starts_with("notes.damaged-")));
    }
    #[test]
    fn deleted_notes_last_30_days() {
        let mut s = Store::default();
        let t = 100 * 86_400_000;
        s.notes = vec![note("live", "x"), Note { gone: Some(t - 29 * 86_400_000), ..note("recent", "x") }, Note { gone: Some(t - 31 * 86_400_000), ..note("old", "x") }];
        assert!(s.purge(t));
        assert_eq!(s.notes.iter().map(|n| n.id.as_str()).collect::<Vec<_>>(), ["live", "recent"]);
    }
    #[test]
    fn new_notes_never_cover_each_other() {
        let scr = Rect { x: -1920, y: 0, w: 1920, h: 1040 }; // a screen to the left of the main one
        let mut taken: Vec<Rect> = vec![];
        for _ in 0..20 {
            let (x, y) = free_place(scr, 260, 220, 16, &taken);
            let r = Rect { x, y, w: 260, h: 220 };
            assert!(r.reachable(&[scr]) && !taken.iter().any(|t| t.hits(&r)), "{r:?}");
            taken.push(r);
        }
        assert_eq!((taken[0].x, taken[0].y), (-276, 16));
        for _ in 0..30 {
            let (x, y) = free_place(scr, 260, 220, 16, &taken); // full: still on the screen
            let r = Rect { x, y, w: 260, h: 220 };
            assert!(r.reachable(&[scr]));
            taken.push(r);
        }
    }
    #[test]
    fn note_on_an_unplugged_screen_is_unreachable() {
        let laptop = Rect { x: 0, y: 0, w: 2560, h: 1560 };
        assert!(!Rect { x: 3000, y: 100, w: 260, h: 220 }.reachable(&[laptop]));
        assert!(!Rect { x: 100, y: -300, w: 260, h: 220 }.reachable(&[laptop]));
        assert!(Rect { x: 100, y: 100, w: 260, h: 220 }.reachable(&[laptop]));
    }
    #[test]
    fn hand_over_leaves_one_whole_file() {
        let d = dir("hand");
        let f = hand_over(&d, "n-1", &[Task { title: "Call \"Bob\"".into(), notes: String::new() }]).unwrap();
        let v: serde_json::Value = serde_json::from_str(&fs::read_to_string(d.join(&f)).unwrap()).unwrap();
        assert_eq!(v["tasks"][0]["title"], "Call \"Bob\"");
        assert_eq!(fs::read_dir(&d).unwrap().count(), 1);
    }
}
