use rusqlite::Connection;

use crate::error::AppResult;

struct Migration {
    version: i64,
    sql: &'static str,
}

const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        sql: include_str!("../../migrations/0001_init.sql"),
    },
    Migration {
        version: 2,
        sql: include_str!("../../migrations/0002_v1_0_5_features.sql"),
    },
];

/// Runs all pending embedded SQLite migrations idempotently inside transactions.
pub fn run_migrations(conn: &mut Connection) -> AppResult<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY NOT NULL,
            applied_at TEXT NOT NULL
        );",
    )?;

    let current_version: i64 = conn.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
        [],
        |row| row.get(0),
    )?;

    let now = chrono::Utc::now().to_rfc3339();

    for migration in MIGRATIONS {
        if migration.version > current_version {
            let tx = conn.transaction()?;
            tx.execute_batch(migration.sql)?;
            tx.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (?1, ?2)",
                rusqlite::params![migration.version, now],
            )?;
            tx.commit()?;
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_apply_and_are_idempotent() {
        let mut conn = Connection::open_in_memory().expect("in-memory sqlite");
        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .expect("enable fk");

        run_migrations(&mut conn).expect("first migration run");
        run_migrations(&mut conn).expect("second idempotent migration run");

        let version: i64 = conn
            .query_row("SELECT MAX(version) FROM schema_migrations", [], |r| {
                r.get(0)
            })
            .expect("read schema version");
        assert_eq!(version, 2);

        let table_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN (
                    'wallets', 'finance_categories', 'transactions', 'saving_goals',
                    'personal_items', 'item_links', 'focus_topics', 'focus_sessions',
                    'daily_logbooks', 'app_settings', 'habits', 'habit_logs'
                )",
                [],
                |r| r.get(0),
            )
            .expect("count tables");
        assert_eq!(table_count, 12);
    }
}
