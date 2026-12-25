use serde::Serialize;
use thiserror::Error;

/// Unified application error returned over Tauri IPC.
/// Internal SQL strings and filesystem paths are never leaked to the UI.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("{0}")]
    Validation(String),

    #[error("Terjadi kesalahan saat memproses database lokal.")]
    Database(#[from] rusqlite::Error),

    #[error("Terjadi kesalahan saat mengakses penyimpanan lokal.")]
    Io(#[from] std::io::Error),

    #[error("Terjadi kesalahan sinkronisasi state aplikasi.")]
    StateLock,

    #[error("{0}")]
    NotFound(String),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ErrorPayload {
    code: &'static str,
    message: String,
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::Validation(_) => "VALIDATION_ERROR",
            Self::Database(_) => "DB_ERROR",
            Self::Io(_) => "IO_ERROR",
            Self::StateLock => "STATE_ERROR",
            Self::NotFound(_) => "NOT_FOUND",
        }
    }
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        ErrorPayload {
            code: self.code(),
            message: self.to_string(),
        }
        .serialize(serializer)
    }
}

pub type AppResult<T> = Result<T, AppError>;
