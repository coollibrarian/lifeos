use std::fs;

use chrono::Utc;
use rusqlite::{params, Connection};
use tauri::State;
use uuid::Uuid;

use crate::db::DbState;
use crate::error::{AppError, AppResult};
use crate::models::items::{
    CompleteItemWithFinanceInput, ItemLink, PersonalItem, SaveItemPhotoInput,
    UpsertPersonalItemInput,
};

fn is_valid_http_url(raw: &str) -> bool {
    let trimmed = raw.trim().to_ascii_lowercase();
    trimmed.starts_with("http://") || trimmed.starts_with("https://")
}

fn load_links_for_item(conn: &Connection, item_id: &str) -> AppResult<Vec<ItemLink>> {
    let mut stmt = conn.prepare(
        "SELECT id, item_id, store_name, url, price_idr, is_primary
         FROM item_links
         WHERE item_id = ?1
         ORDER BY is_primary DESC, created_at ASC",
    )?;
    let rows = stmt.query_map(params![item_id], |row| {
        Ok(ItemLink {
            id: row.get(0)?,
            item_id: row.get(1)?,
            store_name: row.get(2)?,
            url: row.get(3)?,
            price_idr: row.get(4)?,
            is_primary: row.get::<_, i64>(5)? != 0,
        })
    })?;
    let mut links = Vec::new();
    for row in rows {
        links.push(row?);
    }
    Ok(links)
}

pub fn query_personal_items(
    conn: &Connection,
    flow_type: Option<&str>,
) -> AppResult<Vec<PersonalItem>> {
    let mut items = Vec::new();
    if let Some(flow) = flow_type.filter(|v| !v.trim().is_empty()) {
        let mut stmt = conn.prepare(
            "SELECT id, name, category, flow_type, action_type, status, priority,
                    estimated_price, final_price, target_note, photo_path,
                    saving_goal_id, transaction_id, cooling_off_until,
                    created_at, updated_at, completed_at
             FROM personal_items
             WHERE flow_type = ?1
             ORDER BY status ASC, created_at DESC",
        )?;
        let rows = stmt.query_map(params![flow], map_personal_item)?;
        for row in rows {
            items.push(row?);
        }
    } else {
        let mut stmt = conn.prepare(
            "SELECT id, name, category, flow_type, action_type, status, priority,
                    estimated_price, final_price, target_note, photo_path,
                    saving_goal_id, transaction_id, cooling_off_until,
                    created_at, updated_at, completed_at
             FROM personal_items
             ORDER BY status ASC, created_at DESC",
        )?;
        let rows = stmt.query_map([], map_personal_item)?;
        for row in rows {
            items.push(row?);
        }
    }

    for item in &mut items {
        item.links = load_links_for_item(conn, &item.id)?;
    }

    Ok(items)
}

fn map_personal_item(row: &rusqlite::Row<'_>) -> rusqlite::Result<PersonalItem> {
    Ok(PersonalItem {
        id: row.get(0)?,
        name: row.get(1)?,
        category: row.get(2)?,
        flow_type: row.get(3)?,
        action_type: row.get(4)?,
        status: row.get(5)?,
        priority: row.get(6)?,
        estimated_price: row.get(7)?,
        final_price: row.get(8)?,
        target_note: row.get(9)?,
        photo_path: row.get(10)?,
        saving_goal_id: row.get(11)?,
        transaction_id: row.get(12)?,
        cooling_off_until: row.get(13)?,
        links: Vec::new(),
        created_at: row.get(14)?,
        updated_at: row.get(15)?,
        completed_at: row.get(16)?,
    })
}

pub fn save_personal_item(
    conn: &mut Connection,
    input: &UpsertPersonalItemInput,
) -> AppResult<PersonalItem> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Validation("Nama barang wajib diisi.".to_string()));
    }
    if input.flow_type != "wishlist" && input.flow_type != "declutter" {
        return Err(AppError::Validation(
            "Alur barang harus wishlist atau declutter.".to_string(),
        ));
    }
    for link in &input.links {
        if !is_valid_http_url(&link.url) {
            return Err(AppError::Validation(
                "URL toko harus diawali http:// atau https://".to_string(),
            ));
        }
    }

    let now = Utc::now().to_rfc3339();
    let id = input
        .id
        .clone()
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| Uuid::now_v7().to_string());
    let category = input
        .category
        .clone()
        .unwrap_or_else(|| "general".to_string());
    let status = input
        .status
        .clone()
        .unwrap_or_else(|| "pending".to_string());
    let priority = input
        .priority
        .clone()
        .unwrap_or_else(|| "medium".to_string());

    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO personal_items (
            id, name, category, flow_type, action_type, status, priority,
            estimated_price, target_note, photo_path, saving_goal_id,
            cooling_off_until, created_at, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            category = excluded.category,
            flow_type = excluded.flow_type,
            action_type = excluded.action_type,
            status = excluded.status,
            priority = excluded.priority,
            estimated_price = excluded.estimated_price,
            target_note = excluded.target_note,
            photo_path = excluded.photo_path,
            saving_goal_id = excluded.saving_goal_id,
            cooling_off_until = excluded.cooling_off_until,
            updated_at = excluded.updated_at",
        params![
            id,
            name,
            category,
            input.flow_type,
            input.action_type,
            status,
            priority,
            input.estimated_price,
            input.target_note,
            input.photo_path,
            input.saving_goal_id,
            input.cooling_off_until,
            now
        ],
    )?;

    tx.execute("DELETE FROM item_links WHERE item_id = ?1", params![id])?;
    for link in &input.links {
        let link_id = Uuid::now_v7().to_string();
        tx.execute(
            "INSERT INTO item_links (id, item_id, store_name, url, price_idr, is_primary, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                link_id,
                id,
                link.store_name.trim(),
                link.url.trim(),
                link.price_idr,
                if link.is_primary { 1 } else { 0 },
                now
            ],
        )?;
    }
    tx.commit()?;

    query_personal_items(conn, None)?
        .into_iter()
        .find(|item| item.id == id)
        .ok_or_else(|| AppError::NotFound("Barang tidak ditemukan.".to_string()))
}

/// Atomically marks a personal item completed and optionally inserts a matching finance transaction.
pub fn complete_item_atomic(
    conn: &mut Connection,
    input: &CompleteItemWithFinanceInput,
) -> AppResult<PersonalItem> {
    let tx = conn.transaction()?;
    let (item_name, action_type, estimated_price): (String, String, Option<i64>) = tx
        .query_row(
            "SELECT name, action_type, estimated_price FROM personal_items WHERE id = ?1",
            params![input.item_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .map_err(|_| AppError::NotFound("Barang tidak ditemukan.".to_string()))?;

    let now = Utc::now().to_rfc3339();
    let final_price = input.final_price_idr.or(estimated_price);
    let mut created_tx_id: Option<String> = None;

    if let Some(wallet_id) = input
        .wallet_id
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        let amount = final_price.unwrap_or(0);
        if (action_type == "buy" || action_type == "sell") && amount > 0 {
            let tx_type = if action_type == "buy" {
                "expense"
            } else {
                "income"
            };
            let tx_id = Uuid::now_v7().to_string();
            let note = input
                .note
                .clone()
                .filter(|v| !v.trim().is_empty())
                .unwrap_or_else(|| {
                    if action_type == "buy" {
                        format!("Pembelian wishlist: {item_name}")
                    } else {
                        format!("Hasil jual declutter: {item_name}")
                    }
                });
            tx.execute(
                "INSERT INTO transactions (id, wallet_id, type, amount, note, transacted_at, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
                params![tx_id, wallet_id, tx_type, amount, note, now],
            )?;
            created_tx_id = Some(tx_id);
        }
    }

    tx.execute(
        "UPDATE personal_items
         SET status = 'completed',
             final_price = ?1,
             transaction_id = COALESCE(?2, transaction_id),
             completed_at = ?3,
             updated_at = ?3
         WHERE id = ?4",
        params![final_price, created_tx_id, now, input.item_id],
    )?;

    tx.commit()?;

    query_personal_items(conn, None)?
        .into_iter()
        .find(|item| item.id == input.item_id)
        .ok_or_else(|| AppError::NotFound("Barang tidak ditemukan.".to_string()))
}

#[tauri::command]
pub fn list_personal_items(
    state: State<'_, DbState>,
    flow_type: Option<String>,
) -> AppResult<Vec<PersonalItem>> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    query_personal_items(&conn, flow_type.as_deref())
}

#[tauri::command]
pub fn upsert_personal_item(
    state: State<'_, DbState>,
    input: UpsertPersonalItemInput,
) -> AppResult<PersonalItem> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    save_personal_item(&mut conn, &input)
}

#[tauri::command]
pub fn delete_personal_item(state: State<'_, DbState>, item_id: String) -> AppResult<()> {
    let conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    conn.execute(
        "DELETE FROM personal_items WHERE id = ?1",
        params![item_id],
    )?;
    Ok(())
}

#[tauri::command]
pub fn complete_item_with_finance(
    state: State<'_, DbState>,
    input: CompleteItemWithFinanceInput,
) -> AppResult<PersonalItem> {
    let mut conn = state.conn.lock().map_err(|_| AppError::StateLock)?;
    complete_item_atomic(&mut conn, &input)
}

#[tauri::command]
pub fn save_item_photo(
    state: State<'_, DbState>,
    input: SaveItemPhotoInput,
) -> AppResult<String> {
    if input.bytes.is_empty() {
        return Err(AppError::Validation("File foto kosong.".to_string()));
    }
    if input.bytes.len() > 2 * 1024 * 1024 {
        return Err(AppError::Validation(
            "Ukuran foto melebihi batas 2 MB.".to_string(),
        ));
    }

    let file_name = format!("{}.webp", Uuid::now_v7());
    let target_path = state.media_dir.join(&file_name);
    fs::write(target_path, &input.bytes)?;
    Ok(format!("media/items/{file_name}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::finance::{insert_or_update_wallet, query_wallets};
    use crate::db::setup_test_db;
    use crate::models::finance::UpsertWalletInput;
    use crate::models::items::ItemLinkInput;

    #[test]
    fn atomic_wishlist_purchase_updates_item_and_wallet() {
        let mut conn = setup_test_db();
        let wallet = insert_or_update_wallet(
            &conn,
            &UpsertWalletInput {
                id: None,
                name: "Utama".to_string(),
                r#type: "bank".to_string(),
                initial_balance: 1_000_000,
                is_archived: false,
            },
        )
        .expect("wallet");

        let item = save_personal_item(
            &mut conn,
            &UpsertPersonalItemInput {
                id: None,
                name: "Stand Laptop".to_string(),
                category: Some("desk".to_string()),
                flow_type: "wishlist".to_string(),
                action_type: "buy".to_string(),
                status: Some("pending".to_string()),
                priority: Some("high".to_string()),
                estimated_price: Some(250_000),
                target_note: None,
                photo_path: None,
                saving_goal_id: None,
                cooling_off_until: None,
                links: vec![ItemLinkInput {
                    store_name: "Tokopedia".to_string(),
                    url: "https://tokopedia.com/stand-laptop".to_string(),
                    price_idr: Some(245_000),
                    is_primary: true,
                }],
            },
        )
        .expect("save wishlist item");

        let completed = complete_item_atomic(
            &mut conn,
            &CompleteItemWithFinanceInput {
                item_id: item.id,
                wallet_id: Some(wallet.id.clone()),
                final_price_idr: Some(245_000),
                note: None,
            },
        )
        .expect("complete atomically");

        assert_eq!(completed.status, "completed");
        assert!(completed.transaction_id.is_some());

        let wallets = query_wallets(&conn).expect("wallets");
        let after = wallets.iter().find(|w| w.id == wallet.id).expect("wallet after");
        assert_eq!(after.current_balance, 755_000);
    }
}
