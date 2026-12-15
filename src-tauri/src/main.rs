#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
};
use tauri::Manager;

struct Ledger(PathBuf);

#[derive(serde::Serialize)]
struct Snapshot {
    revision: i64,
    document: String,
}

fn open(path: &Ledger) -> rusqlite::Result<Connection> {
    let db = Connection::open(&path.0)?;
    db.execute_batch(
        "PRAGMA synchronous = FULL;
         CREATE TABLE IF NOT EXISTS ledger (
             revision INTEGER PRIMARY KEY, document TEXT NOT NULL CHECK(json_valid(document))
         );",
    )?;
    Ok(db)
}

fn snapshot(path: &Ledger, revision: Option<i64>) -> rusqlite::Result<Option<Snapshot>> {
    open(path)?
        .query_row(
            "SELECT revision, document FROM ledger
             WHERE revision = coalesce(?1, (SELECT max(revision) FROM ledger))",
            [revision],
            |r| {
                Ok(Snapshot {
                    revision: r.get(0)?,
                    document: r.get(1)?,
                })
            },
        )
        .optional()
}

#[tauri::command]
fn load(path: tauri::State<'_, Ledger>, revision: Option<i64>) -> Result<Option<Snapshot>, String> {
    snapshot(&path, revision).map_err(|e| e.to_string())
}

// List just the ids. Loading three full documents at startup can cost 96 MiB before IPC.
fn revisions(path: &Ledger) -> rusqlite::Result<Vec<i64>> {
    let db = open(path)?;
    let mut stmt = db.prepare("SELECT revision FROM ledger ORDER BY revision DESC LIMIT 3")?;
    let rows = stmt.query_map([], |r| r.get(0))?;
    rows.collect()
}

#[tauri::command]
fn list_revisions(path: tauri::State<'_, Ledger>) -> Result<Vec<i64>, String> {
    revisions(&path).map_err(|e| e.to_string())
}

// Compare revisions under the write lock so a second window cannot clobber edits.
fn store(path: &Ledger, revision: i64, document: &str) -> rusqlite::Result<i64> {
    let mut db = open(path)?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let current: i64 = tx.query_row("SELECT coalesce(max(revision),0) FROM ledger", [], |r| {
        r.get(0)
    })?;
    if revision != current {
        return Ok(-1);
    }
    let next = current + 1;
    tx.execute("INSERT INTO ledger VALUES (?1,?2)", params![next, document])?;
    tx.execute("DELETE FROM ledger WHERE revision <= ?1", [next - 3])?;
    tx.commit()?;
    Ok(next)
}

#[tauri::command]
fn save(path: tauri::State<'_, Ledger>, revision: i64, document: String) -> Result<i64, String> {
    store(&path, revision, &document).map_err(|e| e.to_string())
}

fn replace_export(
    dest: &Path,
    write: impl FnOnce(&mut fs::File) -> io::Result<()>,
) -> io::Result<()> {
    // A sibling file keeps the final rename on one volume. Never truncate the last good backup.
    static SERIAL: AtomicU64 = AtomicU64::new(0);
    let (temp, mut out) = loop {
        let id = SERIAL.fetch_add(1, Ordering::Relaxed);
        let path = dest.with_file_name(format!(".cashify-{}-{id}.tmp", std::process::id()));
        match fs::File::create_new(&path) {
            Ok(file) => break (path, file),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    };
    let written = write(&mut out).and_then(|_| out.sync_all());
    drop(out);
    let result = written.and_then(|_| fs::rename(&temp, dest));
    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

#[tauri::command]
async fn export_file(csv: bool, data: String) -> Result<bool, String> {
    let (name, ext) = if csv {
        ("Cashify.csv", "csv")
    } else {
        ("Cashify.backup.json", "json")
    };
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name(name)
        .add_filter("Cashify", &[ext])
        .save_file()
        .await
    else {
        return Ok(false);
    };
    if !file
        .path()
        .extension()
        .is_some_and(|v| v.eq_ignore_ascii_case(ext))
    {
        return Err("extension".into());
    }
    replace_export(file.path(), |out| out.write_all(data.as_bytes()))
        .map(|_| true)
        .map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_local_data_dir()?;
            fs::create_dir_all(&dir)?;
            app.manage(Ledger(dir.join("cashify.sqlite3")));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load,
            list_revisions,
            save,
            export_file
        ])
        .run(tauri::generate_context!())
        .expect("Cannot open Cashify");
}

#[cfg(test)]
mod tests {
    use super::*;
    fn test_path(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!(
            "cashify-{label}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ))
    }

    #[test]
    fn durable_conflicts_and_rollback() {
        let path = Ledger(test_path("rollback"));
        assert_eq!(store(&path, 0, "{\"amount\":120}").unwrap(), 1);
        assert_eq!(store(&path, 0, "{}").unwrap(), -1);
        assert!(store(&path, 1, "broken").is_err());
        let value: String = open(&path)
            .unwrap()
            .query_row("SELECT document FROM ledger", [], |r| r.get(0))
            .unwrap();
        assert_eq!(value, "{\"amount\":120}");
        for i in 1..6 {
            assert_eq!(store(&path, i, "{}").unwrap(), i + 1);
        }
        let revs: i64 = open(&path)
            .unwrap()
            .query_row("SELECT count(*) FROM ledger", [], |r| r.get(0))
            .unwrap();
        assert_eq!(revs, 3);
        fs::remove_file(path.0).unwrap();
    }

    #[test]
    fn recovery_is_a_new_save_and_cannot_overwrite_a_concurrent_change() {
        let path = Ledger(test_path("recovery"));
        assert!(snapshot(&path, None).unwrap().is_none());
        for n in 1..=4 {
            assert_eq!(store(&path, n - 1, &format!("[{n}]")).unwrap(), n);
        }
        assert_eq!(revisions(&path).unwrap(), [4, 3, 2]);
        assert!(snapshot(&path, Some(1)).unwrap().is_none());
        let prior = snapshot(&path, Some(2)).unwrap().unwrap();
        assert_eq!(prior.document, "[2]");
        assert_eq!(snapshot(&path, None).unwrap().unwrap().document, "[4]");
        assert_eq!(store(&path, 4, &prior.document).unwrap(), 5);
        assert_eq!(revisions(&path).unwrap(), [5, 4, 3]);
        assert_eq!(snapshot(&path, None).unwrap().unwrap().document, "[2]");
        let before = snapshot(&path, Some(4)).unwrap().unwrap();
        assert_eq!(before.document, "[4]");
        assert_eq!(store(&path, 5, "[6]").unwrap(), 6);
        assert_eq!(store(&path, 5, &before.document).unwrap(), -1);
        assert_eq!(snapshot(&path, None).unwrap().unwrap().document, "[6]");
        fs::remove_file(path.0).unwrap();
    }

    #[test]
    fn export_preserves_original_on_partial_write_or_rename_failure() {
        let dir = test_path("export");
        fs::create_dir(&dir).unwrap();
        let dest = dir.join("book.json");
        replace_export(&dest, |out| out.write_all(b"old")).unwrap();
        let failure = replace_export(&dest, |out| {
            out.write_all(b"incomplete")?;
            assert_eq!(fs::read(&dest)?, b"old");
            Err(io::Error::other("simulated write failure"))
        });
        assert!(failure.is_err());
        assert_eq!(fs::read(&dest).unwrap(), b"old");
        replace_export(&dest, |out| out.write_all(b"complete")).unwrap();
        assert_eq!(fs::read(&dest).unwrap(), b"complete");
        let blocked = dir.join("blocked.csv");
        fs::create_dir(&blocked).unwrap();
        assert!(replace_export(&blocked, |out| out.write_all(b"test")).is_err());
        assert!(blocked.is_dir());
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 2);
        fs::remove_dir_all(dir).unwrap();
    }
}
