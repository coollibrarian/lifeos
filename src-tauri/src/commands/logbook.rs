use chrono::Utc;
use rusqlite::{params, Connection};
use tauri::State;
use uuid::Uuid;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::logbook::{DailyLogbook, UpsertDailyLogbookInput};

pub fn query_logbooks_by_month(
    conn: &Connection,
    year_month: &str,
) -> AppResult<Vec<DailyLogbook>> {
    let pattern = format!("{year_month}%");
    let mut stmt = conn.prepare(
        "SELECT id, log_date, activities, lessons_learned, obstacles,
                mood_score, energy_score, created_at, updated_at
         FROM daily_logbooks
         WHERE log_date LIKE ?1
         ORDER BY log_date DESC",
    )?;
    let rows = stmt.query_map(params![pattern], |row| {
        Ok(DailyLogbook {
            id: row.get(0)?,
            log_date: row.get(1)?,
            activities: row.get(2)?,
            lessons_learned: row.get(3)?,
            obstacles: row.get(4)?,
            mood_score: row.get(5)?,
            energy_score: row.get(6)?,
            created_at: row.get(7)?,
            updated_at: row.get(8)?,
        })
    })?;
    let mut list = Vec::new();
    for row in rows {
        list.push(row?);
    }
    Ok(list)
}

#[tauri::command]
pub fn upsert_daily_logbook(
    state: State<'_, DbState>,
    input: UpsertDailyLogbookInput,
) -> AppResult<DailyLogbook> {
    if !(1..=5).contains(&input.mood_score) || !(1..=5).contains(&input.energy_score) {
        return Err(AppError::Validation(
            "Skor mood dan energi harus berada di rentang 1–5.".to_string(),
        ));
    }
    if input.log_date.trim().len() != 10 {
        return Err(AppError::Validation(
            "Format tanggal logbook harus YYYY-MM-DD.".to_string(),
        ));
    }

    let now = Utc::now().to_rfc3339();
    let id = Uuid::now_v7().to_string();
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;

    conn.execute(
        "INSERT INTO daily_logbooks (id, log_date, activities, lessons_learned, obstacles, mood_score, energy_score, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)
         ON CONFLICT(log_date) DO UPDATE SET
           activities = excluded.activities,
           lessons_learned = excluded.lessons_learned,
           obstacles = excluded.obstacles,
           mood_score = excluded.mood_score,
           energy_score = excluded.energy_score,
           updated_at = excluded.updated_at",
        params![
            id,
            input.log_date.trim(),
            input.activities.trim(),
            input.lessons_learned.trim(),
            input.obstacles.trim(),
            input.mood_score,
            input.energy_score,
            now
        ],
    )?;

    conn.query_row(
        "SELECT id, log_date, activities, lessons_learned, obstacles,
                mood_score, energy_score, created_at, updated_at
         FROM daily_logbooks
         WHERE log_date = ?1",
        params![input.log_date.trim()],
        |row| {
            Ok(DailyLogbook {
                id: row.get(0)?,
                log_date: row.get(1)?,
                activities: row.get(2)?,
                lessons_learned: row.get(3)?,
                obstacles: row.get(4)?,
                mood_score: row.get(5)?,
                energy_score: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        },
    )
    .map_err(AppError::Database)
}

#[tauri::command]
pub fn list_logbooks_by_month(
    state: State<'_, DbState>,
    year_month: String,
) -> AppResult<Vec<DailyLogbook>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    query_logbooks_by_month(&conn, year_month.trim())
}
