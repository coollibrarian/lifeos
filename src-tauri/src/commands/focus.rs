use chrono::{Duration, Local, Utc};
use rusqlite::{params, Connection};
use tauri::State;
use uuid::Uuid;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::focus::{
    FocusSession, FocusStats, FocusTopic, SaveFocusSessionInput, UpsertFocusTopicInput,
};

const DEFAULT_DAILY_TARGET_MINUTES: i64 = 180;

pub fn query_focus_topics(conn: &Connection) -> AppResult<Vec<FocusTopic>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, daily_target_minutes, color, is_active, created_at, updated_at
         FROM focus_topics
         ORDER BY is_active DESC, created_at ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(FocusTopic {
            id: row.get(0)?,
            name: row.get(1)?,
            daily_target_minutes: row.get(2)?,
            color: row.get(3)?,
            is_active: row.get::<_, i64>(4)? != 0,
            created_at: row.get(5)?,
            updated_at: row.get(6)?,
        })
    })?;
    let mut topics = Vec::new();
    for row in rows {
        topics.push(row?);
    }
    Ok(topics)
}

pub fn query_focus_stats(conn: &Connection, today_date: &str, week_start: &str) -> AppResult<FocusStats> {
    let (today_minutes, session_count_today): (i64, i64) = conn.query_row(
        "SELECT COALESCE(SUM(duration_minutes), 0), COUNT(*)
         FROM focus_sessions
         WHERE session_date = ?1",
        params![today_date],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;

    let week_minutes: i64 = conn.query_row(
        "SELECT COALESCE(SUM(duration_minutes), 0)
         FROM focus_sessions
         WHERE session_date >= ?1 AND session_date <= ?2",
        params![week_start, today_date],
        |row| row.get(0),
    )?;

    let configured_target: i64 = conn.query_row(
        "SELECT COALESCE(SUM(daily_target_minutes), 0)
         FROM focus_topics
         WHERE is_active = 1",
        [],
        |row| row.get(0),
    )?;

    Ok(FocusStats {
        today_minutes,
        daily_target_minutes: if configured_target > 0 {
            configured_target
        } else {
            DEFAULT_DAILY_TARGET_MINUTES
        },
        week_minutes,
        session_count_today,
    })
}

#[tauri::command]
pub fn list_focus_topics(state: State<'_, DbState>) -> AppResult<Vec<FocusTopic>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    query_focus_topics(&conn)
}

#[tauri::command]
pub fn upsert_focus_topic(
    state: State<'_, DbState>,
    input: UpsertFocusTopicInput,
) -> AppResult<FocusTopic> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Nama topik fokus wajib diisi.".to_string()));
    }
    if input.daily_target_minutes <= 0 {
        return Err(AppError::Validation(
            "Target menit harian harus lebih dari 0.".to_string(),
        ));
    }

    let now = Utc::now().to_rfc3339();
    let id = input
        .id
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Uuid::now_v7().to_string());
    let color = input.color.unwrap_or_else(|| "#2f5d50".to_string());
    let is_active = input.is_active.unwrap_or(true);

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "INSERT INTO focus_topics (id, name, daily_target_minutes, color, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           daily_target_minutes = excluded.daily_target_minutes,
           color = excluded.color,
           is_active = excluded.is_active,
           updated_at = excluded.updated_at",
        params![id, name, input.daily_target_minutes, color, if is_active { 1 } else { 0 }, now],
    )?;

    Ok(FocusTopic {
        id,
        name: name.to_string(),
        daily_target_minutes: input.daily_target_minutes,
        color,
        is_active,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_focus_topic(state: State<'_, DbState>, topic_id: String) -> AppResult<()> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let tx = conn.transaction()?;
    tx.execute(
        "DELETE FROM focus_sessions WHERE topic_id = ?1",
        params![topic_id],
    )?;
    tx.execute(
        "DELETE FROM focus_topics WHERE id = ?1",
        params![topic_id],
    )?;
    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn save_focus_session(
    state: State<'_, DbState>,
    input: SaveFocusSessionInput,
) -> AppResult<FocusSession> {
    if input.duration_minutes <= 0 {
        return Err(AppError::Validation(
            "Durasi sesi fokus harus lebih dari 0 menit.".to_string(),
        ));
    }
    if !matches!(input.mode.as_str(), "pomodoro" | "stopwatch" | "manual") {
        return Err(AppError::Validation("Mode fokus tidak valid.".to_string()));
    }

    let now = Utc::now().to_rfc3339();
    let session_date = input
        .session_date
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Local::now().format("%Y-%m-%d").to_string());
    let id = Uuid::now_v7().to_string();
    let note = input
        .focus_note
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string);

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "INSERT INTO focus_sessions (id, topic_id, mode, duration_minutes, started_at, ended_at, session_date, focus_note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            id,
            input.topic_id,
            input.mode,
            input.duration_minutes,
            input.started_at,
            input.ended_at,
            session_date,
            note,
            now
        ],
    )?;

    Ok(FocusSession {
        id,
        topic_id: input.topic_id,
        mode: input.mode,
        duration_minutes: input.duration_minutes,
        started_at: input.started_at,
        ended_at: input.ended_at,
        session_date,
        focus_note: note,
        created_at: now,
    })
}

#[tauri::command]
pub fn get_focus_stats(state: State<'_, DbState>) -> AppResult<FocusStats> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let today = Local::now().date_naive();
    let week_start = today - Duration::days(6);
    query_focus_stats(
        &conn,
        &today.format("%Y-%m-%d").to_string(),
        &week_start.format("%Y-%m-%d").to_string(),
    )
}
