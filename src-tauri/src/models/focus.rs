use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusTopic {
    pub id: String,
    pub name: String,
    pub daily_target_minutes: i64,
    pub color: String,
    pub is_active: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertFocusTopicInput {
    pub id: Option<String>,
    pub name: String,
    pub daily_target_minutes: i64,
    pub color: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusSession {
    pub id: String,
    pub topic_id: String,
    pub mode: String,
    pub duration_minutes: i64,
    pub started_at: String,
    pub ended_at: String,
    pub session_date: String,
    pub focus_note: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveFocusSessionInput {
    pub topic_id: String,
    pub mode: String,
    pub duration_minutes: i64,
    pub started_at: String,
    pub ended_at: String,
    pub session_date: Option<String>,
    pub focus_note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusStats {
    pub today_minutes: i64,
    pub daily_target_minutes: i64,
    pub week_minutes: i64,
    pub session_count_today: i64,
}
