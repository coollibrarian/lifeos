use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

use chrono::Local;
use rusqlite::params;
use tauri::State;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

use crate::db::{DbState, DB_FILE_NAME};
use crate::error::{AppError, AppResult};
use crate::models::backup::BackupInfo;

const MAX_AUTO_BACKUPS: usize = 7;

fn is_safe_zip_entry(name: &str) -> bool {
    let path = Path::new(name);
    if path.is_absolute() {
        return false;
    }
    !path
        .components()
        .any(|c| matches!(c, Component::ParentDir | Component::RootDir | Component::Prefix(_)))
}

fn rotate_old_backups(backups_dir: &Path) -> AppResult<()> {
    let mut files: Vec<PathBuf> = fs::read_dir(backups_dir)?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.extension()
                .and_then(|e| e.to_str())
                .map(|ext| ext.eq_ignore_ascii_case("db"))
                .unwrap_or(false)
        })
        .collect();

    files.sort();
    while files.len() > MAX_AUTO_BACKUPS {
        if let Some(oldest) = files.first().cloned() {
            let _ = fs::remove_file(oldest);
            files.remove(0);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn run_daily_auto_backup(state: State<'_, DbState>) -> AppResult<BackupInfo> {
    let date_tag = Local::now().format("%Y-%m-%d").to_string();
    let file_name = format!("life_os_auto_{date_tag}.db");
    let backup_path = state.backups_dir.join(&file_name);
    let backup_path_str = backup_path
        .to_str()
        .ok_or_else(|| AppError::Validation("Path backup tidak valid.".to_string()))?;

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    if backup_path.exists() {
        let _ = fs::remove_file(&backup_path);
    }
    conn.execute("VACUUM INTO ?1", params![backup_path_str])?;
    drop(conn);

    rotate_old_backups(&state.backups_dir)?;
    let metadata = fs::metadata(&backup_path)?;

    Ok(BackupInfo {
        file_name,
        path: backup_path_str.to_string(),
        size_bytes: metadata.len(),
    })
}

#[tauri::command]
pub fn export_backup_zip(
    state: State<'_, DbState>,
    destination_path: String,
) -> AppResult<BackupInfo> {
    let trimmed = destination_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation(
            "Backup export path is required.".to_string(),
        ));
    }
    let raw_dest = PathBuf::from(trimmed);
    let dest = if raw_dest.is_absolute() {
        raw_dest
    } else {
        let safe_name = raw_dest
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|n| !n.is_empty())
            .ok_or_else(|| AppError::Validation("Invalid backup file name.".to_string()))?;
        state.backups_dir.join(safe_name)
    };

    let snapshot_path = state.backups_dir.join("export_snapshot.db");
    if snapshot_path.exists() {
        let _ = fs::remove_file(&snapshot_path);
    }
    let snapshot_str = snapshot_path
        .to_str()
        .ok_or_else(|| AppError::Validation("Path snapshot tidak valid.".to_string()))?;

    {
        let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
        conn.execute("VACUUM INTO ?1", params![snapshot_str])?;
    }

    let file = File::create(&dest)?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    zip.start_file(DB_FILE_NAME, options)
        .map_err(|_| AppError::Io(std::io::Error::other("zip start_file failed")))?;
    let mut db_bytes = Vec::new();
    File::open(&snapshot_path)?.read_to_end(&mut db_bytes)?;
    zip.write_all(&db_bytes)?;

    if state.media_dir.exists() {
        for entry in fs::read_dir(&state.media_dir)?.filter_map(Result::ok) {
            let path = entry.path();
            if path.is_file() {
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    let archive_name = format!("media/items/{name}");
                    zip.start_file(archive_name, options)
                        .map_err(|_| AppError::Io(std::io::Error::other("zip media failed")))?;
                    let mut media_bytes = Vec::new();
                    File::open(&path)?.read_to_end(&mut media_bytes)?;
                    zip.write_all(&media_bytes)?;
                }
            }
        }
    }

    zip.finish()
        .map_err(|_| AppError::Io(std::io::Error::other("zip finish failed")))?;
    let _ = fs::remove_file(&snapshot_path);

    let metadata = fs::metadata(&dest)?;
    let file_name = dest
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("life_os_backup.zip")
        .to_string();

    let resolved_path = dest.to_str().unwrap_or(trimmed).to_string();

    Ok(BackupInfo {
        file_name,
        path: resolved_path,
        size_bytes: metadata.len(),
    })
}

#[tauri::command]
pub fn import_backup_zip(state: State<'_, DbState>, zip_path: String) -> AppResult<()> {
    let trimmed = zip_path.trim();
    let raw_src = PathBuf::from(trimmed);
    let resolved_src = if raw_src.is_absolute() {
        raw_src
    } else {
        let safe_name = raw_src
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|n| !n.is_empty())
            .ok_or_else(|| AppError::Validation("Invalid backup file name.".to_string()))?;
        state.backups_dir.join(safe_name)
    };
    let source = File::open(&resolved_src)?;
    let mut archive = ZipArchive::new(source)
        .map_err(|_| AppError::Validation("File arsip .zip tidak valid.".to_string()))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|_| AppError::Validation("Gagal membaca isi arsip .zip.".to_string()))?;
        let name = entry.name().to_string();
        if !is_safe_zip_entry(&name) {
            return Err(AppError::Validation(
                "Arsip .zip ditolak karena mengandung path tidak aman.".to_string(),
            ));
        }

        if entry.is_dir() {
            continue;
        }

        if name == DB_FILE_NAME {
            let restore_path = state.backups_dir.join("pending_restore.db");
            let mut out = File::create(&restore_path)?;
            std::io::copy(&mut entry, &mut out)?;
        } else if name.starts_with("media/items/") {
            let target = state.app_data_dir.join(&name);
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent)?;
            }
            let mut out = File::create(&target)?;
            std::io::copy(&mut entry, &mut out)?;
        }
    }

    Ok(())
}

#[tauri::command]
pub fn export_text_file(
    state: State<'_, DbState>,
    file_name: String,
    content: String,
) -> AppResult<BackupInfo> {
    let safe_name = Path::new(file_name.trim())
        .file_name()
        .and_then(|n| n.to_str())
        .filter(|n| !n.is_empty())
        .ok_or_else(|| AppError::Validation("Invalid export file name.".to_string()))?
        .to_string();

    let dest = state.backups_dir.join(&safe_name);
    fs::write(&dest, content.as_bytes())?;
    let metadata = fs::metadata(&dest)?;
    let path_str = dest
        .to_str()
        .unwrap_or(&safe_name)
        .to_string();

    Ok(BackupInfo {
        file_name: safe_name,
        path: path_str,
        size_bytes: metadata.len(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_zip_slip_paths() {
        assert!(is_safe_zip_entry("life_os.db"));
        assert!(is_safe_zip_entry("media/items/photo.webp"));
        assert!(!is_safe_zip_entry("../evil.txt"));
        assert!(!is_safe_zip_entry("/etc/passwd"));
        assert!(!is_safe_zip_entry("media/../../evil.db"));
    }
}
