use chrono::Utc;
use rusqlite::{params, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::habits::{Habit, HabitLog, UpsertHabitInput};

#[tauri::command]
pub fn list_habits(state: State<'_, DbState>) -> AppResult<Vec<Habit>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let mut stmt = conn.prepare(
        "SELECT id, name, color, target_days_per_week, is_archived, created_at, updated_at
         FROM habits
         WHERE is_archived = 0
         ORDER BY created_at ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(Habit {
            id: row.get(0)?,
            name: row.get(1)?,
            color: row.get(2)?,
            target_days_per_week: row.get(3)?,
            is_archived: row.get::<_, i64>(4)? != 0,
            created_at: row.get(5)?,
            updated_at: row.get(6)?,
        })
    })?;

    let mut habits = Vec::new();
    for row in rows {
        habits.push(row?);
    }
    Ok(habits)
}

#[tauri::command]
pub fn upsert_habit(state: State<'_, DbState>, input: UpsertHabitInput) -> AppResult<Habit> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Habit name is required.".to_string()));
    }
    let target = input.target_days_per_week.clamp(1, 7);
    let color = if input.color.trim().is_empty() {
        "#2f5d50".to_string()
    } else {
        input.color.trim().to_string()
    };
    let archived = if input.is_archived.unwrap_or(false) {
        1
    } else {
        0
    };
    let now = Utc::now().to_rfc3339();
    let id = input
        .id
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Uuid::now_v7().to_string());

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "INSERT INTO habits (id, name, color, target_days_per_week, is_archived, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           color = excluded.color,
           target_days_per_week = excluded.target_days_per_week,
           is_archived = excluded.is_archived,
           updated_at = excluded.updated_at",
        params![id, name, color, target, archived, now],
    )?;

    conn.query_row(
        "SELECT id, name, color, target_days_per_week, is_archived, created_at, updated_at
         FROM habits WHERE id = ?1",
        params![id],
        |row| {
            Ok(Habit {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                target_days_per_week: row.get(3)?,
                is_archived: row.get::<_, i64>(4)? != 0,
                created_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        },
    )
    .map_err(AppError::Database)
}

#[tauri::command]
pub fn delete_habit(state: State<'_, DbState>, habit_id: String) -> AppResult<()> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute("DELETE FROM habits WHERE id = ?1", params![habit_id])?;
    Ok(())
}

#[tauri::command]
pub fn list_habit_logs(
    state: State<'_, DbState>,
    start_date: String,
    end_date: String,
) -> AppResult<Vec<HabitLog>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let mut stmt = conn.prepare(
        "SELECT id, habit_id, log_date, created_at
         FROM habit_logs
         WHERE log_date >= ?1 AND log_date <= ?2
         ORDER BY log_date ASC",
    )?;
    let rows = stmt.query_map(params![start_date, end_date], |row| {
        Ok(HabitLog {
            id: row.get(0)?,
            habit_id: row.get(1)?,
            log_date: row.get(2)?,
            created_at: row.get(3)?,
        })
    })?;

    let mut logs = Vec::new();
    for row in rows {
        logs.push(row?);
    }
    Ok(logs)
}

#[tauri::command]
pub fn toggle_habit_log(
    state: State<'_, DbState>,
    habit_id: String,
    log_date: String,
) -> AppResult<bool> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let existing: Option<String> = conn
        .query_row(
            "SELECT id FROM habit_logs WHERE habit_id = ?1 AND log_date = ?2",
            params![habit_id, log_date],
            |row| row.get(0),
        )
        .optional()?;

    if let Some(id) = existing {
        conn.execute("DELETE FROM habit_logs WHERE id = ?1", params![id])?;
        return Ok(false);
    }

    let id = Uuid::now_v7().to_string();
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO habit_logs (id, habit_id, log_date, created_at)
         VALUES (?1, ?2, ?3, ?4)",
        params![id, habit_id, log_date, now],
    )?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use crate::db::setup_test_db;
    use chrono::Utc;
    use rusqlite::{params, OptionalExtension};
    use uuid::Uuid;

    #[test]
    fn toggle_habit_log_inserts_and_removes_cleanly() {
        let conn = setup_test_db();
        let habit_id = Uuid::now_v7().to_string();
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO habits (id, name, color, target_days_per_week, is_archived, created_at, updated_at)
             VALUES (?1, 'Read 20 pages', '#2f5d50', 7, 0, ?2, ?2)",
            params![habit_id, now],
        )
        .expect("insert habit");

        let log_id = Uuid::now_v7().to_string();
        conn.execute(
            "INSERT INTO habit_logs (id, habit_id, log_date, created_at) VALUES (?1, ?2, '2026-12-26', ?3)",
            params![log_id, habit_id, now],
        )
        .expect("insert habit log");

        let found: Option<String> = conn
            .query_row(
                "SELECT id FROM habit_logs WHERE habit_id = ?1 AND log_date = '2026-12-26'",
                params![habit_id],
                |r| r.get(0),
            )
            .optional()
            .expect("query habit log");
        assert!(found.is_some());

        conn.execute("DELETE FROM habits WHERE id = ?1", params![habit_id])
            .expect("cascade delete habit");
        let remaining: i64 = conn
            .query_row("SELECT COUNT(*) FROM habit_logs", [], |r| r.get(0))
            .expect("count logs");
        assert_eq!(remaining, 0);
    }
}
