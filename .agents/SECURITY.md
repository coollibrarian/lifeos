# SECURITY — LifeOS

> Protokol keamanan aplikasi *offline-first* untuk melindungi data finansial, daftar barang, dan catatan pribadi pengguna di perangkat lokal.

> **Version:** v1.0.0
> **Last Updated:** 2026-12-25

---

## 1. Security Architecture

LifeOS menerapkan prinsip **Local Privacy by Default** dan **Least Privilege Capability**:
- **Local Privacy by Default, Online When Needed:** Data inti tersimpan lokal tanpa *analytics tracker* pihak ketiga. Akses jaringan hanya terjadi secara eksplisit untuk kebutuhan *online* (membuka link toko Wishlist via `tauri-plugin-opener` dan sinkronisasi/backup *cloud* opsional jika diaktifkan pengguna).
- **Process Isolation (Tauri v2):** WebView *frontend* tidak memiliki akses langsung ke sistem file perangkat atau SQLite. Seluruh akses hanya melewati perintah `#[tauri::command]` yang disetujui secara eksplisit dan dibatasi oleh *Capabilities* Tauri v2.

---

## 2. Authentication & Local Lock

- **MVP (v0.1):** Mengandalkan kunci layar bawaan perangkat Android (*device-level encryption & lock screen*) karena aplikasi bersifat *single-user* lokal.
- **Phase 3 (v0.3 — Planned):**
  - Penambahan **App Lock lokal** (PIN 6 digit yang di-hash dengan Argon2id atau Biometrik native Android via plugin biometrik Tauri).
  - *Auto-lock timeout* opsional saat aplikasi masuk *background* lebih dari 2 menit.

---

## 3. Authorization & Tauri v2 Capabilities

Karena hanya ada satu pemilik lokal (tidak ada RBAC multi-tenant), otorisasi ditegakkan di tingkat **Capabilities Tauri v2** (`src-tauri/capabilities/default.json`):
- Hanya aktifkan izin minimal yang benar-benar diperlukan (`core:default`, `opener:allow-open-url`, dan ruang lingkup protokol `asset:` yang dibatasi ketat pada subfolder `<app_data_dir>/media/**`).
- **Pembatasan Link Toko Wishlist (`tauri-plugin-opener`):**
  ```json
  {
    "permissions": [
      "core:default",
      {
        "identifier": "opener:allow-open-url",
        "allow": [
          { "url": "https://**" },
          { "url": "http://**" }
        ]
      }
    ]
  }
  ```
  Skema berbahaya seperti `file://`, `javascript:`, `data:`, atau `content://` ditolak keras di level capability maupun validasi kode.

---

## 4. Input Validation & Injection Prevention

- **Frontend Validation:**
  - Validasi format angka Rupiah (bilangan bulat positif), tanggal ISO (`YYYY-MM-DD`), dan format URL (`/^https?:\/\//i`) sebelum mengirim ke IPC.
- **Backend Rust Validation (Mandatory Defense-in-Depth):**
  - Validasi ulang semua argumen di sisi Rust sebelum menyentuh SQLite:
    - `amount > 0`, `duration_minutes > 0`, `mood_score` dan `energy_score` berada di rentang `1..=5`.
    - Validasi enum `flow_type`, `action_type`, `status`, dan `priority` menggunakan tipe enum Rust ketat + constraint `CHECK (...)` di SQLite.
  - **Anti SQL Injection:** Wajib menggunakan *parameterized queries* (`rusqlite::params![...]`). Dilarang keras memakai `format!()` untuk menyisipkan input pengguna ke string SQL.
  - **Anti Path Traversal (Media & Backup):** Saat menyimpan foto barang atau mengimpor arsip `.zip`, normalisasi seluruh path dan tolak entri `.zip` yang mengandung `..` atau path absolut (*Zip Slip protection*).

---

## 5. Data Security & Local Storage Integrity

- **Penyimpanan Privat:** File `life_os.db`, `backups/`, dan `media/` disimpan di `app.path().app_data_dir()` (direktori sandbox internal Android yang tidak bisa dibaca aplikasi lain tanpa akses root).
- **Backup File Handling:**
  - *Auto-backup* harian menggunakan perintah SQLite `VACUUM INTO` sehingga salinan dijamin konsisten meski mode WAL sedang aktif.
  - Saat pengguna mengekspor file `.zip`/JSON ke penyimpanan eksternal (Downloads/SD Card), tampilkan peringatan bahwa file cadangan bersifat *plaintext* dan harus disimpan di tempat aman. (Opsi enkripsi arsip dengan kata sandi direncanakan di v0.3).
- **Secrets Hygiene:** Tidak ada API key di kode. Keystore penandatanganan APK Android (`*.jks`) dan kata sandinya hanya disimpan sebagai *Encrypted Secrets* di GitHub Actions, tidak pernah di-commit ke repositori.

---

## 6. WebView & Content Security Policy (CSP)

- Aktifkan CSP ketat di `src-tauri/tauri.conf.json`:
  - `default-src 'self'`
  - `img-src 'self' asset: http://asset.localhost https://asset.localhost data: blob:`
  - `script-src 'self' 'wasm-unsafe-eval'` *(hanya jika memakai decoder Draco WASM lokal)*
  - `connect-src 'self' https:` *(memblokir koneksi tak terduga non-HTTPS, tetap siap untuk akses online HTTPS terkontrol)*
- Jangan pernah merender catatan pengguna (`note`, `target_note`, `activities`) memakai `dangerouslySetInnerHTML`.
