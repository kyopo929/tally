// PDFs from Tally opened in PdfCraft (storytold/pdfcraft), with what you save there going back into Tally.
// Each PDF being edited has its own folder in this program's data folder:
//   pdf-edit/<key>/<name>.pdf   the copy PdfCraft opens and saves to
//   pdf-edit/<key>/meta.json    which note and file it belongs to (written and read by the page)
//   pdf-edit/<key>/seen         the version of the copy Tally already has
// Tally's page asks every few seconds whether a copy differs from `seen`. Only std here, so the tests run anywhere:
//   rustc --test pdf.rs && ./pdf
use std::{
    fs,
    path::{Path, PathBuf},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const SETTLED: Duration = Duration::from_millis(1500); // a save still being written isn't read yet
const KEEP: Duration = Duration::from_secs(14 * 86400); // copies nobody touched for this long are removed

pub struct Copy {
    pub key: String,
    pub meta: String,
    pub stamp: String,
    pub changed: bool,
}

/// A name Windows accepts for a file, ending in .pdf
fn file_name(name: &str) -> String {
    let n: String = name.chars().map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { ' ' } else { c }).collect();
    let n = n.trim();
    let stem = if n.to_ascii_lowercase().ends_with(".pdf") { &n[..n.len() - 4] } else { n };
    let stem: String = stem.trim_matches(|c| c == '.' || c == ' ').chars().take(80).collect();
    let stem = stem.trim_end_matches(|c| c == '.' || c == ' ');
    let up = stem.split('.').next().unwrap_or("").trim().to_ascii_uppercase();
    let reserved = matches!(up.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (up.len() == 4 && (up.starts_with("COM") || up.starts_with("LPT")) && up.ends_with(|c: char| c.is_ascii_digit()));
    if stem.is_empty() { "Document.pdf".into() } else if reserved { format!("_{stem}.pdf") } else { format!("{stem}.pdf") }
}

fn folder(base: &Path, key: &str) -> Result<PathBuf, String> {
    if key.is_empty() || key.len() > 64 || !key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("Bad key".into());
    }
    Ok(base.join(key))
}

/// The copy in a folder (PdfCraft may leave a temporary file beside it for a moment; only the .pdf counts)
pub fn file(base: &Path, key: &str) -> Result<PathBuf, String> {
    fs::read_dir(folder(base, key)?)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().map(|t| t.is_file()).unwrap_or(false))
        .map(|e| e.path())
        .find(|p| {
            let hidden = p.file_name().map(|n| n.to_string_lossy().starts_with('.')).unwrap_or(true);
            !hidden && p.extension().map(|x| x.eq_ignore_ascii_case("pdf")).unwrap_or(false)
        })
        .ok_or_else(|| "That copy is gone".into())
}

fn stamp(p: &Path) -> Result<(String, SystemTime), String> {
    let m = fs::metadata(p).map_err(|e| e.to_string())?;
    let t = m.modified().map_err(|e| e.to_string())?;
    let n = t.duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    Ok((format!("{n}-{}", m.len()), t))
}

/// Makes the copy for a PDF and returns where it is
pub fn add(base: &Path, key: &str, name: &str, bytes: &[u8], meta: &str) -> Result<PathBuf, String> {
    let head = &bytes[..bytes.len().min(1024)];
    if !head.windows(5).any(|w| w == b"%PDF-") {
        return Err("That file isn't a PDF".into());
    }
    let d = folder(base, key)?;
    if d.exists() {
        return Err("That copy is already there".into());
    }
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    let p = d.join(file_name(name));
    fs::write(&p, bytes).map_err(|e| e.to_string())?;
    let (s, _) = stamp(&p)?;
    seen(base, key, &s, meta)?;
    Ok(p)
}

/// Tally has this version now
pub fn seen(base: &Path, key: &str, stamp: &str, meta: &str) -> Result<(), String> {
    let d = folder(base, key)?;
    fs::write(d.join("meta.json"), meta).map_err(|e| e.to_string())?;
    fs::write(d.join("seen"), stamp).map_err(|e| e.to_string())
}

pub fn list(base: &Path) -> Vec<Copy> {
    let Ok(rd) = fs::read_dir(base) else { return Vec::new() };
    rd.filter_map(|e| e.ok())
        .filter_map(|e| {
            let key = e.file_name().into_string().ok()?;
            let (s, t) = stamp(&file(base, &key).ok()?).ok()?;
            let was = fs::read_to_string(e.path().join("seen")).unwrap_or_default();
            let settled = SystemTime::now().duration_since(t).map(|d| d >= SETTLED).unwrap_or(true);
            Some(Copy { meta: fs::read_to_string(e.path().join("meta.json")).unwrap_or_default(), changed: s != was && settled, stamp: s, key })
        })
        .collect()
}

/// Removes copies not opened or saved for two weeks, but never one with changes Tally doesn't have yet
pub fn clean(base: &Path, now: SystemTime) {
    let Ok(rd) = fs::read_dir(base) else { return };
    for e in rd.filter_map(|e| e.ok()) {
        let Ok(key) = e.file_name().into_string() else { continue };
        let Ok((s, t)) = file(base, &key).and_then(|p| stamp(&p)) else { continue };
        let f = e.path().join("seen");
        let opened = fs::metadata(&f).and_then(|m| m.modified()).unwrap_or(t);
        if fs::read_to_string(&f).map(|was| was == s).unwrap_or(false) && now.duration_since(t.max(opened)).map(|d| d > KEEP).unwrap_or(false) {
            let _ = fs::remove_dir_all(e.path());
        }
    }
}

/// Opened again: counts as used, so `clean` leaves it for another two weeks
pub fn touch(base: &Path, key: &str) {
    if let Ok(d) = folder(base, key) {
        if let Ok(s) = fs::read_to_string(d.join("seen")) {
            let _ = fs::write(d.join("seen"), s);
        }
    }
}

/// The value in `reg query` output: "    InstallDir    REG_SZ    C:\...\PdfCraft\" (the first column depends on Windows' language)
#[cfg_attr(not(windows), allow(dead_code))]
fn reg_value(out: &str) -> Option<&str> {
    out.lines().find_map(|l| l.split_once("REG_SZ")).map(|(_, v)| v.trim().trim_matches('"')).filter(|v| !v.is_empty())
}

/// Where PdfCraft is installed (its installer writes this for one user or for everyone), if it is
#[cfg(windows)]
pub fn app_exe() -> Option<PathBuf> {
    use std::os::windows::process::CommandExt;
    let usual = [("LOCALAPPDATA", r"Programs\ArtCraft\PdfCraft"), ("PROGRAMFILES", r"ArtCraft\PdfCraft")]
        .iter()
        .filter_map(|(v, d)| std::env::var_os(v).map(|r| PathBuf::from(r).join(d).join("pdfcraft.exe")))
        .find(|p| p.is_file());
    usual.or_else(|| {
        ["HKCU", "HKLM"].iter().find_map(|root| {
            let o = std::process::Command::new("reg")
                .args(["query", &format!(r"{root}\Software\Microsoft\Windows\CurrentVersion\App Paths\pdfcraft.exe"), "/ve"])
                .creation_flags(0x0800_0000) // CREATE_NO_WINDOW: no console flashing up
                .output()
                .ok()?;
            let p = PathBuf::from(reg_value(&String::from_utf8_lossy(&o.stdout))?);
            let named = p.file_name().map(|n| n.eq_ignore_ascii_case("pdfcraft.exe")).unwrap_or(false);
            (named && p.is_file()).then_some(p)
        })
    })
}
#[cfg(not(windows))]
pub fn app_exe() -> Option<PathBuf> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    fn base(n: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("tally-pdf-{}-{n}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        d
    }
    #[test]
    fn names() {
        assert_eq!(file_name("Visa: Sam/2026?.PDF"), "Visa  Sam 2026.pdf");
        let up = file_name("..\\..\\evil.exe");
        assert!(up.ends_with("evil.exe.pdf") && !up.contains('\\') && !up.starts_with('.'));
        assert_eq!(file_name(""), "Document.pdf");
        assert_eq!(file_name("con.pdf"), "_con.pdf");
        assert_eq!(file_name("비자.pdf"), "비자.pdf");
        assert!(file_name(&"한".repeat(300)).chars().count() == 84);
    }
    #[test]
    fn keys_stay_inside() {
        let b = base("k");
        for k in ["", "..", "a/b", "a\\b", "C:"] {
            assert!(add(&b, k, "a.pdf", b"%PDF-1.7", "{}").is_err());
        }
        assert!(add(&b, "ok", "a.pdf", b"MZ not a pdf", "{}").is_err());
    }
    #[test]
    fn a_save_is_noticed_once() {
        let b = base("s");
        let p = add(&b, "k1", "Visa.pdf", b"%PDF-1.7 one", "{\"note\":\"n\"}").unwrap();
        assert!(add(&b, "k1", "Visa.pdf", b"%PDF-1.7", "").is_err()); // never overwrites a copy
        assert!(!list(&b)[0].changed);
        fs::write(&p, b"%PDF-1.7 one, edited").unwrap();
        assert!(!list(&b)[0].changed); // just written: wait
        std::thread::sleep(SETTLED + Duration::from_millis(200));
        let c = &list(&b)[0];
        assert!(c.changed && c.meta == "{\"note\":\"n\"}");
        clean(&b, SystemTime::now() + KEEP * 2);
        assert_eq!(list(&b).len(), 1); // not lost while Tally doesn't have it
        seen(&b, "k1", &c.stamp, "{}").unwrap();
        assert!(!list(&b)[0].changed);
        clean(&b, SystemTime::now());
        assert_eq!(list(&b).len(), 1);
        clean(&b, SystemTime::now() + KEEP * 2);
        assert!(list(&b).is_empty());
    }
    #[test]
    fn registry() {
        assert_eq!(reg_value("\r\nHKEY_CURRENT_USER\\x\r\n    (기본값)    REG_SZ    D:\\Apps\\PdfCraft\\pdfcraft.exe\r\n"), Some("D:\\Apps\\PdfCraft\\pdfcraft.exe"));
        assert_eq!(reg_value("ERROR"), None);
    }
}
