use chrono::Local;
use rusqlite::{params, Connection};
use tauri::State;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::dashboard::DashboardHeroState;

const DEFAULT_DAILY_FOCUS_TARGET_MINUTES: i64 = 180;

pub fn query_dashboard_hero_state(
    conn: &Connection,
    today_date: &str,
) -> AppResult<DashboardHeroState> {
    let month_prefix = if today_date.len() >= 7 {
        format!("{}%", &today_date[..7])
    } else {
        format!("{today_date}%")
    };

    let initial_balance: i64 = conn.query_row(
        "SELECT COALESCE(SUM(initial_balance), 0) FROM wallets WHERE is_archived = 0",
        [],
        |row| row.get(0),
    )?;

    let (all_income, all_expense): (i64, i64) = conn.query_row(
        "SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)
         FROM transactions",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;

    let (monthly_income_idr, monthly_expense_idr): (i64, i64) = conn.query_row(
        "SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)
         FROM transactions
         WHERE transacted_at LIKE ?1",
        params![month_prefix],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;

    let total_balance_idr = initial_balance + all_income - all_expense;
    let budget_health_ratio = if monthly_income_idr > 0 {
        ((monthly_income_idr - monthly_expense_idr) as f64 / monthly_income_idr as f64)
            .clamp(0.0, 1.0)
    } else if total_balance_idr > 0 {
        0.5
    } else {
        0.0
    };

    let (high_priority_wishlist_count, total_wishlist_count, pending_declutter_count): (
        i64,
        i64,
        i64,
    ) = conn.query_row(
        "SELECT
            COALESCE(SUM(CASE WHEN flow_type = 'wishlist' AND status = 'pending' AND priority = 'high' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN flow_type = 'wishlist' AND status = 'pending' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN flow_type = 'declutter' AND status = 'pending' THEN 1 ELSE 0 END), 0)
         FROM personal_items",
        [],
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )?;

    let today_focus_minutes: i64 = conn.query_row(
        "SELECT COALESCE(SUM(duration_minutes), 0)
         FROM focus_sessions
         WHERE session_date = ?1",
        params![today_date],
        |row| row.get(0),
    )?;

    let configured_target: i64 = conn.query_row(
        "SELECT COALESCE(SUM(daily_target_minutes), 0)
         FROM focus_topics
         WHERE is_active = 1",
        [],
        |row| row.get(0),
    )?;

    let daily_focus_target_minutes = if configured_target > 0 {
        configured_target
    } else {
        DEFAULT_DAILY_FOCUS_TARGET_MINUTES
    };

    let focus_progress_ratio =
        (today_focus_minutes as f64 / daily_focus_target_minutes as f64).clamp(0.0, 1.0);

    let logbook_mood: Option<i64> = conn
        .query_row(
            "SELECT mood_score FROM daily_logbooks WHERE log_date = ?1",
            params![today_date],
            |row| row.get(0),
        )
        .ok();

    let has_logbook_today = logbook_mood.is_some();
    let mood_score = logbook_mood.unwrap_or(3).clamp(1, 5);

    Ok(DashboardHeroState {
        total_balance_idr,
        monthly_income_idr,
        monthly_expense_idr,
        budget_health_ratio,
        high_priority_wishlist_count,
        total_wishlist_count,
        pending_declutter_count,
        today_focus_minutes,
        daily_focus_target_minutes,
        focus_progress_ratio,
        has_logbook_today,
        mood_score,
        today_date: today_date.to_string(),
    })
}

#[tauri::command]
pub fn get_dashboard_hero_state(state: State<'_, DbState>) -> AppResult<DashboardHeroState> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let today_date = Local::now().format("%Y-%m-%d").to_string();
    query_dashboard_hero_state(&conn, &today_date)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::setup_test_db;
    use uuid::Uuid;

    #[test]
    fn aggregates_dashboard_hero_state_accurately() {
        let conn = setup_test_db();
        let today = "2026-12-25";
        let now = "2026-12-25T09:00:00+07:00";

        let wallet_id = Uuid::now_v7().to_string();
        conn.execute(
            "INSERT INTO wallets (id, name, type, initial_balance, is_archived, created_at, updated_at)
             VALUES (?1, 'Tunai', 'cash', 1000000, 0, ?2, ?2)",
            params![wallet_id, now],
        )
        .expect("insert wallet");

        conn.execute(
            "INSERT INTO transactions (id, wallet_id, type, amount, transacted_at, created_at)
             VALUES (?1, ?2, 'income', 500000, ?3, ?3)",
            params![Uuid::now_v7().to_string(), wallet_id, now],
        )
        .expect("insert income");

        conn.execute(
            "INSERT INTO transactions (id, wallet_id, type, amount, transacted_at, created_at)
             VALUES (?1, ?2, 'expense', 250000, ?3, ?3)",
            params![Uuid::now_v7().to_string(), wallet_id, now],
        )
        .expect("insert expense");

        conn.execute(
            "INSERT INTO personal_items (id, name, flow_type, action_type, status, priority, created_at, updated_at)
             VALUES (?1, 'Headset', 'wishlist', 'buy', 'pending', 'high', ?2, ?2)",
            params![Uuid::now_v7().to_string(), now],
        )
        .expect("insert wishlist item");

        let topic_id = Uuid::now_v7().to_string();
        conn.execute(
            "INSERT INTO focus_topics (id, name, daily_target_minutes, is_active, created_at, updated_at)
             VALUES (?1, 'Rust', 120, 1, ?2, ?2)",
            params![topic_id, now],
        )
        .expect("insert focus topic");

        conn.execute(
            "INSERT INTO focus_sessions (id, topic_id, mode, duration_minutes, started_at, ended_at, session_date, created_at)
             VALUES (?1, ?2, 'pomodoro', 60, ?3, ?3, ?4, ?3)",
            params![Uuid::now_v7().to_string(), topic_id, now, today],
        )
        .expect("insert focus session");

        conn.execute(
            "INSERT INTO daily_logbooks (id, log_date, activities, mood_score, energy_score, created_at, updated_at)
             VALUES (?1, ?2, 'Setup LifeOS', 5, 4, ?3, ?3)",
            params![Uuid::now_v7().to_string(), today, now],
        )
        .expect("insert logbook");

        let hero = query_dashboard_hero_state(&conn, today).expect("query hero state");
        assert_eq!(hero.total_balance_idr, 1_250_000);
        assert_eq!(hero.monthly_income_idr, 500_000);
        assert_eq!(hero.monthly_expense_idr, 250_000);
        assert!((hero.budget_health_ratio - 0.5).abs() < 1e-6);
        assert_eq!(hero.high_priority_wishlist_count, 1);
        assert_eq!(hero.total_wishlist_count, 1);
        assert_eq!(hero.pending_declutter_count, 0);
        assert_eq!(hero.today_focus_minutes, 60);
        assert_eq!(hero.daily_focus_target_minutes, 120);
        assert!((hero.focus_progress_ratio - 0.5).abs() < 1e-6);
        assert!(hero.has_logbook_today);
        assert_eq!(hero.mood_score, 5);
    }
}
