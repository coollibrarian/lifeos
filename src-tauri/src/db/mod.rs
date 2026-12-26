pub mod migrate;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use rusqlite::Connection;

use crate::error::AppResult;

pub const DB_FILE_NAME: &str = "life_os.db";

/// Shared application state holding the SQLite connection and local storage paths.
pub struct DbState {
    pub conn: Mutex<Connection>,
    pub app_data_dir: PathBuf,
    pub media_dir: PathBuf,
    pub backups_dir: PathBuf,
}

impl DbState {
    /// Initializes SQLite in WAL mode with foreign keys enabled and runs migrations.
    pub fn init(app_data_dir: PathBuf) -> AppResult<Self> {
        let media_dir = app_data_dir.join("media").join("items");
        let backups_dir = app_data_dir.join("backups");

        fs::create_dir_all(&app_data_dir)?;
        fs::create_dir_all(&media_dir)?;
        fs::create_dir_all(&backups_dir)?;

        let db_path = app_data_dir.join(DB_FILE_NAME);
        let pending_restore = backups_dir.join("pending_restore.db");
        if pending_restore.exists() {
            let _ = fs::remove_file(app_data_dir.join(format!("{DB_FILE_NAME}-wal")));
            let _ = fs::remove_file(app_data_dir.join(format!("{DB_FILE_NAME}-shm")));
            fs::rename(&pending_restore, &db_path)?;
        }
        let mut conn = open_configured_connection(&db_path)?;
        migrate::run_migrations(&mut conn)?;

        Ok(Self {
            conn: Mutex::new(conn),
            app_data_dir,
            media_dir,
            backups_dir,
        })
    }
}

fn open_configured_connection(db_path: &Path) -> AppResult<Connection> {
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;
         PRAGMA busy_timeout = 5000;",
    )?;
    Ok(conn)
}

#[cfg(test)]
pub fn setup_test_db() -> Connection {
    let mut conn = Connection::open_in_memory().expect("open in-memory sqlite");
    conn.execute_batch("PRAGMA foreign_keys = ON;")
        .expect("enable foreign keys");
    migrate::run_migrations(&mut conn).expect("run migrations");
    conn
}

#[cfg(test)]
mod tests {
    use super::*;
    use uuid::Uuid;

    #[test]
    fn enforces_integer_idr_and_foreign_keys() {
        let conn = setup_test_db();
        let now = chrono::Utc::now().to_rfc3339();
        let wallet_id = Uuid::now_v7().to_string();

        conn.execute(
            "INSERT INTO wallets (id, name, type, initial_balance, is_archived, created_at, updated_at)
             VALUES (?1, ?2, 'cash', 150000, 0, ?3, ?3)",
            rusqlite::params![wallet_id, "Dompet Utama", now],
        )
        .expect("insert wallet");

        let tx_id = Uuid::now_v7().to_string();
        let invalid_tx = conn.execute(
            "INSERT INTO transactions (id, wallet_id, type, amount, transacted_at, created_at)
             VALUES (?1, ?2, 'expense', 0, ?3, ?3)",
            rusqlite::params![tx_id, wallet_id, now],
        );
        assert!(invalid_tx.is_err(), "amount = 0 must violate CHECK constraint");

        let item_id = Uuid::now_v7().to_string();
        let link_id = Uuid::now_v7().to_string();
        conn.execute(
            "INSERT INTO personal_items (id, name, flow_type, action_type, created_at, updated_at)
             VALUES (?1, 'Keyboard', 'wishlist', 'buy', ?2, ?2)",
            rusqlite::params![item_id, now],
        )
        .expect("insert item");
        conn.execute(
            "INSERT INTO item_links (id, item_id, store_name, url, price_idr, created_at)
             VALUES (?1, ?2, 'Tokopedia', 'https://tokopedia.com/example', 450000, ?3)",
            rusqlite::params![link_id, item_id, now],
        )
        .expect("insert item link");

        conn.execute(
            "DELETE FROM personal_items WHERE id = ?1",
            rusqlite::params![item_id],
        )
        .expect("delete item");

        let remaining_links: i64 = conn
            .query_row("SELECT COUNT(*) FROM item_links", [], |r| r.get(0))
            .expect("count remaining links");
        assert_eq!(remaining_links, 0, "ON DELETE CASCADE must remove item_links");
    }
}
