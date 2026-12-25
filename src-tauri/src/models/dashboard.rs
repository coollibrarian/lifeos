use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardHeroState {
    pub total_balance_idr: i64,
    pub monthly_income_idr: i64,
    pub monthly_expense_idr: i64,
    pub budget_health_ratio: f64,
    pub high_priority_wishlist_count: i64,
    pub total_wishlist_count: i64,
    pub pending_declutter_count: i64,
    pub today_focus_minutes: i64,
    pub daily_focus_target_minutes: i64,
    pub focus_progress_ratio: f64,
    pub has_logbook_today: bool,
    pub mood_score: i64,
    pub today_date: String,
}
