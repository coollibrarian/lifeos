use chrono::Utc;
use rusqlite::params;
use tauri::State;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::habits::AppSettingEntry;

#[tauri::command]
pub fn get_all_app_settings(state: State<'_, DbState>) -> AppResult<Vec<AppSettingEntry>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let mut stmt = conn.prepare("SELECT key, value FROM app_settings ORDER BY key ASC")?;
    let rows = stmt.query_map([], |row| {
        Ok(AppSettingEntry {
            key: row.get(0)?,
            value: row.get(1)?,
        })
    })?;

    let mut entries = Vec::new();
    for row in rows {
        entries.push(row?);
    }
    Ok(entries)
}

#[tauri::command]
pub fn set_app_setting(state: State<'_, DbState>, key: String, value: String) -> AppResult<()> {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Setting key is required.".to_string()));
    }
    let now = Utc::now().to_rfc3339();
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "INSERT INTO app_settings (key, value, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = excluded.updated_at",
        params![trimmed, value, now],
    )?;
    Ok(())
}

#[tauri::command]
pub fn delete_app_setting(state: State<'_, DbState>, key: String) -> AppResult<()> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute("DELETE FROM app_settings WHERE key = ?1", params![key.trim()])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use crate::db::setup_test_db;
    use chrono::Utc;
    use rusqlite::params;

    #[test]
    fn app_settings_upsert_and_delete_work() {
        let conn = setup_test_db();
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO app_settings (key, value, updated_at) VALUES (?1, ?2, ?3)",
            params!["monthly_budget", "1500000", now],
        )
        .expect("insert setting");

        let val: String = conn
            .query_row(
                "SELECT value FROM app_settings WHERE key = ?1",
                params!["monthly_budget"],
                |r| r.get(0),
            )
            .expect("read setting");
        assert_eq!(val, "1500000");

        conn.execute("DELETE FROM app_settings WHERE key = ?1", params!["monthly_budget"])
            .expect("delete setting");
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM app_settings", [], |r| r.get(0))
            .expect("count settings");
        assert_eq!(count, 0);
    }
}
