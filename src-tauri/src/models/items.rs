use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemLink {
    pub id: String,
    pub item_id: String,
    pub store_name: String,
    pub url: String,
    pub price_idr: Option<i64>,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemLinkInput {
    pub store_name: String,
    pub url: String,
    pub price_idr: Option<i64>,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalItem {
    pub id: String,
    pub name: String,
    pub category: String,
    pub flow_type: String,
    pub action_type: String,
    pub status: String,
    pub priority: String,
    pub estimated_price: Option<i64>,
    pub final_price: Option<i64>,
    pub target_note: Option<String>,
    pub photo_path: Option<String>,
    pub saving_goal_id: Option<String>,
    pub transaction_id: Option<String>,
    pub cooling_off_until: Option<String>,
    pub links: Vec<ItemLink>,
    pub created_at: String,
    pub updated_at: String,
    pub completed_at: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertPersonalItemInput {
    pub id: Option<String>,
    pub name: String,
    pub category: Option<String>,
    pub flow_type: String,
    pub action_type: String,
    pub status: Option<String>,
    pub priority: Option<String>,
    pub estimated_price: Option<i64>,
    pub target_note: Option<String>,
    pub photo_path: Option<String>,
    pub saving_goal_id: Option<String>,
    pub cooling_off_until: Option<String>,
    pub links: Vec<ItemLinkInput>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompleteItemWithFinanceInput {
    pub item_id: String,
    pub wallet_id: Option<String>,
    pub final_price_idr: Option<i64>,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveItemPhotoInput {
    pub bytes: Vec<u8>,
}
