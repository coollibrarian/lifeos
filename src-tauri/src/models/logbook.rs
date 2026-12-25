use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyLogbook {
    pub id: String,
    pub log_date: String,
    pub activities: String,
    pub lessons_learned: String,
    pub obstacles: String,
    pub mood_score: i64,
    pub energy_score: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertDailyLogbookInput {
    pub log_date: String,
    pub activities: String,
    pub lessons_learned: String,
    pub obstacles: String,
    pub mood_score: i64,
    pub energy_score: i64,
}
