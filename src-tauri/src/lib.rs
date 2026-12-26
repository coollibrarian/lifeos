pub mod commands;
pub mod db;
pub mod error;
pub mod models;

use tauri::Manager;

use crate::db::DbState;

/// Primary application entry point shared between desktop and Android mobile targets.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            #[cfg(mobile)]
            app.handle().plugin(tauri_plugin_biometric::init())?;
            let app_data_dir = app.path().app_data_dir()?;
            let db_state = DbState::init(app_data_dir)?;
            app.manage(db_state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::dashboard::get_dashboard_hero_state,
            commands::finance::list_wallets,
            commands::finance::upsert_wallet,
            commands::finance::delete_wallet,
            commands::finance::list_finance_categories,
            commands::finance::upsert_finance_category,
            commands::finance::delete_finance_category,
            commands::finance::create_transaction,
            commands::finance::update_transaction,
            commands::finance::delete_transaction,
            commands::finance::list_transactions,
            commands::finance::list_saving_goals,
            commands::finance::upsert_saving_goal,
            commands::finance::delete_saving_goal,
            commands::finance::allocate_saving_goal,
            commands::items::list_personal_items,
            commands::items::upsert_personal_item,
            commands::items::delete_personal_item,
            commands::items::complete_item_with_finance,
            commands::items::save_item_photo,
            commands::focus::list_focus_topics,
            commands::focus::upsert_focus_topic,
            commands::focus::delete_focus_topic,
            commands::focus::save_focus_session,
            commands::focus::get_focus_stats,
            commands::logbook::upsert_daily_logbook,
            commands::logbook::list_logbooks_by_month,
            commands::habits::list_habits,
            commands::habits::upsert_habit,
            commands::habits::delete_habit,
            commands::habits::list_habit_logs,
            commands::habits::toggle_habit_log,
            commands::settings::get_all_app_settings,
            commands::settings::set_app_setting,
            commands::settings::delete_app_setting,
            commands::backup::run_daily_auto_backup,
            commands::backup::export_backup_zip,
            commands::backup::import_backup_zip,
            commands::backup::export_text_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running LifeOS application");
}
