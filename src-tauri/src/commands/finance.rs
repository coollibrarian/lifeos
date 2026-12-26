use chrono::Utc;
use rusqlite::{params, Connection};
use tauri::State;
use uuid::Uuid;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::finance::{
    AllocateSavingGoalInput, CreateTransactionInput, FinanceCategory, SavingGoal, Transaction,
    UpdateTransactionInput, UpsertFinanceCategoryInput, UpsertSavingGoalInput, UpsertWalletInput,
    Wallet,
};

fn validate_wallet_type(value: &str) -> AppResult<()> {
    match value {
        "cash" | "bank" | "ewallet" | "investment" => Ok(()),
        _ => Err(AppError::Validation(
            "Tipe dompet tidak valid.".to_string(),
        )),
    }
}

fn validate_tx_type(value: &str) -> AppResult<()> {
    match value {
        "income" | "expense" | "transfer" => Ok(()),
        _ => Err(AppError::Validation(
            "Tipe transaksi tidak valid.".to_string(),
        )),
    }
}

pub fn query_wallets(conn: &Connection) -> AppResult<Vec<Wallet>> {
    let mut stmt = conn.prepare(
        "SELECT
            w.id,
            w.name,
            w.type,
            w.initial_balance,
            w.initial_balance
              + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.wallet_id = w.id AND t.type = 'income'), 0)
              - COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.wallet_id = w.id AND t.type = 'expense'), 0)
              - COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.wallet_id = w.id AND t.type = 'transfer'), 0)
              + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.to_wallet_id = w.id AND t.type = 'transfer'), 0)
              AS current_balance,
            w.is_archived,
            w.created_at,
            w.updated_at
         FROM wallets w
         ORDER BY w.is_archived ASC, w.created_at ASC",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok(Wallet {
            id: row.get(0)?,
            name: row.get(1)?,
            r#type: row.get(2)?,
            initial_balance: row.get(3)?,
            current_balance: row.get(4)?,
            is_archived: row.get::<_, i64>(5)? != 0,
            created_at: row.get(6)?,
            updated_at: row.get(7)?,
        })
    })?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

pub fn insert_or_update_wallet(conn: &Connection, input: &UpsertWalletInput) -> AppResult<Wallet> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Nama dompet wajib diisi.".to_string()));
    }
    validate_wallet_type(&input.r#type)?;

    let now = Utc::now().to_rfc3339();
    let id = input
        .id
        .clone()
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Uuid::now_v7().to_string());

    conn.execute(
        "INSERT INTO wallets (id, name, type, initial_balance, is_archived, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           type = excluded.type,
           initial_balance = excluded.initial_balance,
           is_archived = excluded.is_archived,
           updated_at = excluded.updated_at",
        params![
            id,
            name,
            input.r#type,
            input.initial_balance,
            if input.is_archived { 1 } else { 0 },
            now
        ],
    )?;

    query_wallets(conn)?
        .into_iter()
        .find(|w| w.id == id)
        .ok_or_else(|| AppError::NotFound("Dompet tidak ditemukan.".to_string()))
}

pub fn insert_transaction(
    conn: &Connection,
    input: &CreateTransactionInput,
) -> AppResult<Transaction> {
    validate_tx_type(&input.r#type)?;
    if input.amount <= 0 {
        return Err(AppError::Validation(
            "Nominal transaksi harus lebih dari Rp 0.".to_string(),
        ));
    }

    let to_wallet_id = input
        .to_wallet_id
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string);

    if input.r#type == "transfer" {
        match to_wallet_id.as_deref() {
            None => {
                return Err(AppError::Validation(
                    "Dompet tujuan wajib dipilih untuk transfer.".to_string(),
                ));
            }
            Some(dest) if dest == input.wallet_id => {
                return Err(AppError::Validation(
                    "Dompet asal dan tujuan tidak boleh sama.".to_string(),
                ));
            }
            _ => {}
        }
    } else if to_wallet_id.is_some() {
        return Err(AppError::Validation(
            "Dompet tujuan hanya berlaku untuk transfer.".to_string(),
        ));
    }

    let now = Utc::now().to_rfc3339();
    let transacted_at = input
        .transacted_at
        .clone()
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| now.clone());
    let id = Uuid::now_v7().to_string();
    let note = input
        .note
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string);

    conn.execute(
        "INSERT INTO transactions (id, wallet_id, to_wallet_id, category_id, type, amount, note, transacted_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            id,
            input.wallet_id,
            to_wallet_id,
            input.category_id,
            input.r#type,
            input.amount,
            note,
            transacted_at,
            now
        ],
    )?;

    Ok(Transaction {
        id,
        wallet_id: input.wallet_id.clone(),
        to_wallet_id,
        category_id: input.category_id.clone(),
        r#type: input.r#type.clone(),
        amount: input.amount,
        note,
        transacted_at,
        created_at: now,
    })
}

pub fn query_transactions(
    conn: &Connection,
    month_prefix: Option<&str>,
) -> AppResult<Vec<Transaction>> {
    let mut result = Vec::new();
    if let Some(prefix) = month_prefix.filter(|v| !v.trim().is_empty()) {
        let like_pattern = format!("{prefix}%");
        let mut stmt = conn.prepare(
            "SELECT id, wallet_id, to_wallet_id, category_id, type, amount, note, transacted_at, created_at
             FROM transactions
             WHERE transacted_at LIKE ?1
             ORDER BY transacted_at DESC, created_at DESC",
        )?;
        let rows = stmt.query_map(params![like_pattern], map_transaction)?;
        for row in rows {
            result.push(row?);
        }
    } else {
        let mut stmt = conn.prepare(
            "SELECT id, wallet_id, to_wallet_id, category_id, type, amount, note, transacted_at, created_at
             FROM transactions
             ORDER BY transacted_at DESC, created_at DESC
             LIMIT 100",
        )?;
        let rows = stmt.query_map([], map_transaction)?;
        for row in rows {
            result.push(row?);
        }
    }
    Ok(result)
}

fn map_transaction(row: &rusqlite::Row<'_>) -> rusqlite::Result<Transaction> {
    Ok(Transaction {
        id: row.get(0)?,
        wallet_id: row.get(1)?,
        to_wallet_id: row.get(2)?,
        category_id: row.get(3)?,
        r#type: row.get(4)?,
        amount: row.get(5)?,
        note: row.get(6)?,
        transacted_at: row.get(7)?,
        created_at: row.get(8)?,
    })
}

#[tauri::command]
pub fn list_wallets(state: State<'_, DbState>) -> AppResult<Vec<Wallet>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    query_wallets(&conn)
}

#[tauri::command]
pub fn upsert_wallet(state: State<'_, DbState>, input: UpsertWalletInput) -> AppResult<Wallet> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    insert_or_update_wallet(&conn, &input)
}

#[tauri::command]
pub fn delete_wallet(state: State<'_, DbState>, wallet_id: String) -> AppResult<()> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let tx = conn.transaction()?;
    tx.execute(
        "UPDATE saving_goals SET wallet_id = NULL WHERE wallet_id = ?1",
        params![wallet_id],
    )?;
    tx.execute(
        "DELETE FROM transactions WHERE wallet_id = ?1 OR to_wallet_id = ?1",
        params![wallet_id],
    )?;
    tx.execute("DELETE FROM wallets WHERE id = ?1", params![wallet_id])?;
    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn list_finance_categories(state: State<'_, DbState>) -> AppResult<Vec<FinanceCategory>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let mut stmt = conn.prepare(
        "SELECT id, name, type, icon, color FROM finance_categories ORDER BY type ASC, name ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(FinanceCategory {
            id: row.get(0)?,
            name: row.get(1)?,
            r#type: row.get(2)?,
            icon: row.get(3)?,
            color: row.get(4)?,
        })
    })?;
    let mut items = Vec::new();
    for row in rows {
        items.push(row?);
    }
    Ok(items)
}

#[tauri::command]
pub fn upsert_finance_category(
    state: State<'_, DbState>,
    input: UpsertFinanceCategoryInput,
) -> AppResult<FinanceCategory> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation(
            "Category name is required.".to_string(),
        ));
    }
    if input.r#type != "income" && input.r#type != "expense" {
        return Err(AppError::Validation(
            "Category type must be income or expense.".to_string(),
        ));
    }

    let now = Utc::now().to_rfc3339();
    let id = input
        .id
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Uuid::now_v7().to_string());
    let icon = if input.icon.trim().is_empty() {
        "tag".to_string()
    } else {
        input.icon.trim().to_string()
    };
    let color = if input.color.trim().is_empty() {
        "#2f5d50".to_string()
    } else {
        input.color.trim().to_string()
    };

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "INSERT INTO finance_categories (id, name, type, icon, color, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           type = excluded.type,
           icon = excluded.icon,
           color = excluded.color",
        params![id, name, input.r#type, icon, color, now],
    )?;

    Ok(FinanceCategory {
        id,
        name: name.to_string(),
        r#type: input.r#type,
        icon,
        color,
    })
}

#[tauri::command]
pub fn delete_finance_category(state: State<'_, DbState>, category_id: String) -> AppResult<()> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let tx = conn.transaction()?;
    tx.execute(
        "UPDATE transactions SET category_id = NULL WHERE category_id = ?1",
        params![category_id],
    )?;
    tx.execute(
        "DELETE FROM finance_categories WHERE id = ?1",
        params![category_id],
    )?;
    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn create_transaction(
    state: State<'_, DbState>,
    input: CreateTransactionInput,
) -> AppResult<Transaction> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    insert_transaction(&conn, &input)
}

#[tauri::command]
pub fn update_transaction(
    state: State<'_, DbState>,
    input: UpdateTransactionInput,
) -> AppResult<Transaction> {
    validate_tx_type(&input.r#type)?;
    if input.amount <= 0 {
        return Err(AppError::Validation(
            "Transaction amount must be greater than Rp 0.".to_string(),
        ));
    }
    let to_wallet_id = input
        .to_wallet_id
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string);

    if input.r#type == "transfer" {
        match to_wallet_id.as_deref() {
            None => {
                return Err(AppError::Validation(
                    "Destination wallet is required for transfers.".to_string(),
                ));
            }
            Some(dest) if dest == input.wallet_id => {
                return Err(AppError::Validation(
                    "Source and destination wallets must be different.".to_string(),
                ));
            }
            _ => {}
        }
    } else if to_wallet_id.is_some() {
        return Err(AppError::Validation(
            "Destination wallet only applies to transfers.".to_string(),
        ));
    }

    let note = input
        .note
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string);

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "UPDATE transactions
         SET wallet_id = ?1, to_wallet_id = ?2, category_id = ?3, type = ?4, amount = ?5, note = ?6
         WHERE id = ?7",
        params![
            input.wallet_id,
            to_wallet_id,
            input.category_id,
            input.r#type,
            input.amount,
            note,
            input.id
        ],
    )?;

    conn.query_row(
        "SELECT id, wallet_id, to_wallet_id, category_id, type, amount, note, transacted_at, created_at
         FROM transactions WHERE id = ?1",
        params![input.id],
        map_transaction,
    )
    .map_err(|_| AppError::NotFound("Transaction not found.".to_string()))
}

#[tauri::command]
pub fn delete_transaction(state: State<'_, DbState>, transaction_id: String) -> AppResult<()> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let tx = conn.transaction()?;
    tx.execute(
        "UPDATE personal_items SET transaction_id = NULL WHERE transaction_id = ?1",
        params![transaction_id],
    )?;
    tx.execute(
        "DELETE FROM transactions WHERE id = ?1",
        params![transaction_id],
    )?;
    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn delete_saving_goal(state: State<'_, DbState>, goal_id: String) -> AppResult<()> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let tx = conn.transaction()?;
    tx.execute(
        "UPDATE personal_items SET saving_goal_id = NULL WHERE saving_goal_id = ?1",
        params![goal_id],
    )?;
    tx.execute("DELETE FROM saving_goals WHERE id = ?1", params![goal_id])?;
    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn list_transactions(
    state: State<'_, DbState>,
    month_prefix: Option<String>,
) -> AppResult<Vec<Transaction>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    query_transactions(&conn, month_prefix.as_deref())
}

#[tauri::command]
pub fn list_saving_goals(state: State<'_, DbState>) -> AppResult<Vec<SavingGoal>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let mut stmt = conn.prepare(
        "SELECT id, name, target_amount, current_amount, wallet_id, deadline_date, status, created_at, updated_at
         FROM saving_goals
         ORDER BY status ASC, created_at DESC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(SavingGoal {
            id: row.get(0)?,
            name: row.get(1)?,
            target_amount: row.get(2)?,
            current_amount: row.get(3)?,
            wallet_id: row.get(4)?,
            deadline_date: row.get(5)?,
            status: row.get(6)?,
            created_at: row.get(7)?,
            updated_at: row.get(8)?,
        })
    })?;
    let mut goals = Vec::new();
    for row in rows {
        goals.push(row?);
    }
    Ok(goals)
}

#[tauri::command]
pub fn upsert_saving_goal(
    state: State<'_, DbState>,
    input: UpsertSavingGoalInput,
) -> AppResult<SavingGoal> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation(
            "Nama target tabungan wajib diisi.".to_string(),
        ));
    }
    if input.target_amount <= 0 {
        return Err(AppError::Validation(
            "Target tabungan harus lebih dari Rp 0.".to_string(),
        ));
    }
    if input.current_amount < 0 {
        return Err(AppError::Validation(
            "Nominal terkumpul tidak boleh negatif.".to_string(),
        ));
    }

    let status = input
        .status
        .unwrap_or_else(|| "active".to_string());
    let now = Utc::now().to_rfc3339();
    let id = input
        .id
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Uuid::now_v7().to_string());

    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "INSERT INTO saving_goals (id, name, target_amount, current_amount, wallet_id, deadline_date, status, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           target_amount = excluded.target_amount,
           current_amount = excluded.current_amount,
           wallet_id = excluded.wallet_id,
           deadline_date = excluded.deadline_date,
           status = excluded.status,
           updated_at = excluded.updated_at",
        params![
            id,
            name,
            input.target_amount,
            input.current_amount,
            input.wallet_id,
            input.deadline_date,
            status,
            now
        ],
    )?;

    Ok(SavingGoal {
        id,
        name: name.to_string(),
        target_amount: input.target_amount,
        current_amount: input.current_amount,
        wallet_id: input.wallet_id,
        deadline_date: input.deadline_date,
        status,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn allocate_saving_goal(
    state: State<'_, DbState>,
    input: AllocateSavingGoalInput,
) -> AppResult<SavingGoal> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    let now = Utc::now().to_rfc3339();

    let (current, target): (i64, i64) = conn
        .query_row(
            "SELECT current_amount, target_amount FROM saving_goals WHERE id = ?1",
            params![input.goal_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|_| AppError::NotFound("Target tabungan tidak ditemukan.".to_string()))?;

    let updated_amount = (current + input.delta_amount).max(0);
    let next_status = if updated_amount >= target {
        "completed"
    } else {
        "active"
    };

    conn.execute(
        "UPDATE saving_goals SET current_amount = ?1, status = ?2, updated_at = ?3 WHERE id = ?4",
        params![updated_amount, next_status, now, input.goal_id],
    )?;

    conn.query_row(
        "SELECT id, name, target_amount, current_amount, wallet_id, deadline_date, status, created_at, updated_at
         FROM saving_goals WHERE id = ?1",
        params![input.goal_id],
        |row| {
            Ok(SavingGoal {
                id: row.get(0)?,
                name: row.get(1)?,
                target_amount: row.get(2)?,
                current_amount: row.get(3)?,
                wallet_id: row.get(4)?,
                deadline_date: row.get(5)?,
                status: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        },
    )
    .map_err(AppError::Database)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::setup_test_db;

    #[test]
    fn wallet_balance_and_transfer_math_are_exact_integers() {
        let conn = setup_test_db();
        let cash = insert_or_update_wallet(
            &conn,
            &UpsertWalletInput {
                id: None,
                name: "Tunai".to_string(),
                r#type: "cash".to_string(),
                initial_balance: 500_000,
                is_archived: false,
            },
        )
        .expect("create cash wallet");
        let bank = insert_or_update_wallet(
            &conn,
            &UpsertWalletInput {
                id: None,
                name: "Bank".to_string(),
                r#type: "bank".to_string(),
                initial_balance: 1_000_000,
                is_archived: false,
            },
        )
        .expect("create bank wallet");

        insert_transaction(
            &conn,
            &CreateTransactionInput {
                wallet_id: bank.id.clone(),
                to_wallet_id: None,
                category_id: None,
                r#type: "income".to_string(),
                amount: 2_000_000,
                note: Some("Gaji".to_string()),
                transacted_at: None,
            },
        )
        .expect("income");

        insert_transaction(
            &conn,
            &CreateTransactionInput {
                wallet_id: bank.id.clone(),
                to_wallet_id: Some(cash.id.clone()),
                category_id: None,
                r#type: "transfer".to_string(),
                amount: 350_000,
                note: Some("Tarik tunai".to_string()),
                transacted_at: None,
            },
        )
        .expect("transfer");

        insert_transaction(
            &conn,
            &CreateTransactionInput {
                wallet_id: cash.id.clone(),
                to_wallet_id: None,
                category_id: None,
                r#type: "expense".to_string(),
                amount: 50_000,
                note: Some("Kopi".to_string()),
                transacted_at: None,
            },
        )
        .expect("expense");

        let wallets = query_wallets(&conn).expect("list wallets");
        let cash_after = wallets.iter().find(|w| w.id == cash.id).expect("cash");
        let bank_after = wallets.iter().find(|w| w.id == bank.id).expect("bank");
        assert_eq!(cash_after.current_balance, 800_000);
        assert_eq!(bank_after.current_balance, 2_650_000);
    }
}
