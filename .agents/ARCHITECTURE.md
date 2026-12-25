# ARCHITECTURE — LifeOS

> Dokumen ini menjelaskan bagaimana sistem **LifeOS** dibangun secara fundamental: arsitektur lokal-pertama (*offline-first*), lapisan Rust-Tauri-React, skema SQLite, serta kontrak IPC.

> **Version:** v1.0.0
> **Last Updated:** 2026-12-25

---

## 1. System Overview

LifeOS menggunakan arsitektur **Embedded Offline-First + Online-Ready Hybrid App** berbasis **Tauri v2**. Seluruh fitur inti, penyimpanan SQLite lokal, dan UI/3D berjalan penuh tanpa internet di dalam WebView (Vite + React + Three.js) dan proses **Rust** melalui jembatan IPC Tauri. Saat *online*, aplikasi mendukung integrasi eksternal (misalnya membuka link toko via `tauri-plugin-opener`) serta disiapkan secara modular untuk sinkronisasi/backup *cloud* opsional menggunakan *primary key* `UUIDv7`.

```text
+-------------------------------------------------------------------+
|                     ANDROID / DESKTOP DEVICE                      |
|                                                                   |
|  +-------------------------------------------------------------+  |
|  |  PRESENTATION LAYER (WebView: React 19 + Tailwind + R3F)    |  |
|  |  - HeroCanvas3D (frameloop="demand", tap-to-interact)       |  |
|  |  - Mobile Views: Dashboard, Finance, Items, Focus, Logbook  |  |
|  |  - Typed IPC Bridge (src/lib/tauri.ts)                      |  |
|  +------------------------------+------------------------------+  |
|                                 | Tauri IPC invoke() / asset://   |
|  +------------------------------v------------------------------+  |
|  |  APPLICATION LAYER (Rust - src-tauri/src/lib.rs)            |  |
|  |  - #[tauri::command] Handlers (finance, items, focus, etc.) |  |
|  |  - Validation, Atomic Transactions, AppError Serialization  |  |
|  |  - Plugins: tauri-plugin-opener (external marketplace URLs) |  |
|  +--------------+-------------------------------+--------------+  |
|                 |                               |                 |
|  +--------------v--------------+  +-------------v--------------+  |
|  |  DATA ACCESS LAYER          |  |  LOCAL FILE STORAGE        |  |
|  |  - rusqlite (bundled)       |  |  - media/items/*.webp      |  |
|  |  - life_os.db (WAL Mode)    |  |  - backups/*.db (7-day)    |  |
|  |  - Auto Migrations          |  |  - Export/Import .zip/JSON |  |
|  +-----------------------------+  +----------------------------+  |
+-------------------------------------------------------------------+
```

---

## 2. Architecture Layers

- **Presentation Layer (`src/`):**
  - React 19 + TypeScript (Strict) + Tailwind CSS untuk antarmuka 2D mobile-first.
  - Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei` untuk Hero Diorama 3D.
  - Berkomunikasi dengan *backend* semata-mata lewat fungsi pembungkus bertipe di `src/lib/tauri.ts`.
- **Application / IPC Layer (`src-tauri/src/commands/`, `src-tauri/src/lib.rs`):**
  - Mengekspos perintah `#[tauri::command]` ke *frontend* dengan DTO beranotasi `#[serde(rename_all = "camelCase")]`.
  - Menggunakan `#[cfg_attr(mobile, tauri::mobile_entry_point)]` di `lib.rs` karena Android memuat aplikasi sebagai *shared library* (`.so`).
  - Mengelola plugin sistem seperti `tauri-plugin-opener` untuk melompat ke aplikasi *marketplace*/browser eksternal saat pengguna mengetuk link toko wishlist.
- **Data Access & Storage Layer (`src-tauri/src/db/`):**
  - `rusqlite` dengan fitur `bundled` sehingga mesin SQLite tertanam langsung dalam biner Rust (bebas inkonsistensi versi `libsqlite` antar vendor Android).
  - File database disimpan secara persisten di `app.path().app_data_dir()` dengan nama `life_os.db`.
  - Gambar produk/barang disimpan sebagai file `.webp` terkompresi di `<app_data_dir>/media/items/` dan disajikan ke UI via protokol `asset://` (`convertFileSrc`).

---

## 3. Directory Structure

```text
life-os/
├── AGENTS.md                        # Aturan permanen untuk AI Agents
├── .agents/                         # Dokumentasi arsitektur, PRD, desain, dll.
├── .github/workflows/
│   └── android-build.yml            # Build APK otomatis di cloud
├── public/
│   └── draco/                       # Decoder Draco lokal (jika .glb terkompresi)
├── src/                             # FRONTEND (React + TS + R3F + Tailwind)
│   ├── main.tsx
│   ├── App.tsx                      # Shell utama + Bottom Navigation Bar
│   ├── lib/
│   │   ├── tauri.ts                 # Pembungkus invoke() & openUrl() bertipe ketat
│   │   └── cn.ts                    # Utilitas penggabung class Tailwind
│   ├── types/                       # Kontrak data TypeScript (sinkron dgn Rust)
│   ├── utils/                       # Format IDR, tanggal lokal, hitung cooling-off
│   ├── components/
│   │   ├── ui/                      # Button, Card, BottomSheet, Input, Badge
│   │   └── shared/                  # FAB, Toast, ConfirmDialog
│   └── features/
│       ├── dashboard/               # HeroCanvas3D.tsx, DeskDiorama.tsx, SummaryOverlay
│       ├── finance/                 # Dompet, transaksi cepat, sinking funds
│       ├── items/                   # Tab Wishlist (link toko) & Tab Declutter
│       ├── focus/                   # Timer Pomodoro/Stopwatch & statistik topik
│       ├── logbook/                 # Editor jurnal harian & arsip kalender
│       └── settings/                # Backup/Restore .zip & JSON, info penyimpanan
└── src-tauri/                       # BACKEND RUST & TARGET ANDROID
    ├── Cargo.toml
    ├── tauri.conf.json
    ├── capabilities/default.json    # Izin plugin Tauri v2 (termasuk opener URL)
    ├── migrations/0001_init.sql     # Skema database SQLite awal
    ├── gen/android/                 # Proyek Android hasil `tauri android init`
    └── src/
        ├── main.rs                  # Entry point desktop
        ├── lib.rs                   # Entry point utama & mobile_entry_point
        ├── error.rs                 # Enum AppError (thiserror + Serialize)
        ├── db/
        │   ├── mod.rs               # Koneksi SQLite, WAL mode, Mutex state
        │   └── migrate.rs           # Runner migrasi SQL otomatis saat startup
        ├── models/                  # Struct Rust (finance, items, focus, logbook, dashboard)
        └── commands/                # Command IPC per modul + backup.rs
```

---

## 4. Database Schema

### ERD Summary
- **Modul Keuangan:** `wallets` (1) -> (N) `transactions` (serta opsional `to_wallet_id` untuk transfer); `finance_categories` (1) -> (N) `transactions`; `wallets` (1) -> (N) `saving_goals`.
- **Modul Manajemen Barang:** `personal_items` (1) -> (N) `item_links` (multi-toko untuk perbandingan harga). `personal_items` memiliki relasi opsional ke `saving_goals(id)` (tabungan pembelian) dan `transactions(id)` (pencatatan otomatis saat dibeli atau terjual).
- **Modul Fokus:** `focus_topics` (1) -> (N) `focus_sessions`.
- **Modul Logbook:** `daily_logbooks` berdiri mandiri dengan batasan `UNIQUE(log_date)` (1 entri per hari).

### Core Models (`src-tauri/migrations/0001_init.sql`)

| Modul | Tabel | Deskripsi & Kolom Kunci |
| :--- | :--- | :--- |
| **Keuangan** | `wallets` | `id` (UUIDv7), `name`, `type` (`cash`/`bank`/`ewallet`/`investment`), `initial_balance` (`INTEGER`), `is_archived` |
| **Keuangan** | `finance_categories` | `id`, `name`, `type` (`income`/`expense`), `icon`, `color` |
| **Keuangan** | `transactions` | `id`, `wallet_id`, `to_wallet_id`, `category_id`, `type` (`income`/`expense`/`transfer`), `amount` (`INTEGER > 0`), `transacted_at` |
| **Keuangan** | `saving_goals` | `id`, `name`, `target_amount`, `current_amount`, `wallet_id`, `deadline_date`, `status` |
| **Barang** | `personal_items` | `id`, `name`, `category`, `flow_type` (`wishlist`/`declutter`), `action_type` (`buy`/`discard`/`donate`/`sell`), `status`, `priority`, `estimated_price`, `final_price`, `target_note`, `photo_path`, `saving_goal_id`, `transaction_id` |
| **Barang** | `item_links` | `id`, `item_id` (CASCADE), `store_name`, `url`, `price_idr`, `is_primary` |
| **Fokus** | `focus_topics` | `id`, `name`, `daily_target_minutes`, `color`, `is_active` |
| **Fokus** | `focus_sessions` | `id`, `topic_id`, `mode` (`pomodoro`/`stopwatch`/`manual`), `duration_minutes`, `started_at`, `ended_at`, `session_date`, `focus_note` |
| **Logbook** | `daily_logbooks` | `id`, `log_date` (`UNIQUE`), `activities`, `lessons_learned`, `obstacles`, `mood_score` (1–5), `energy_score` (1–5) |

**Indeks Wajib:** `idx_transactions_date`, `idx_transactions_wallet`, `idx_items_flow_status`, `idx_item_links_item`, `idx_focus_sessions_date`, `idx_focus_sessions_topic`, `idx_daily_logbooks_date`.

---

## 5. IPC Command Design (Local API)

- **Format Respons Standar:**
  - Sukses: JSON `camelCase` bertipe langsung (`T`).
  - Galat: `AppError` terstruktur `{ "code": "VALIDATION_ERROR" | "DB_ERROR" | "IO_ERROR", "message": "..." }`.

| Command (`#[tauri::command]`) | Modul | Deskripsi |
| :--- | :--- | :--- |
| `get_dashboard_hero_state` | Dashboard | Mengembalikan `DashboardHeroState` (rasio anggaran, jumlah wishlist prioritas, declutter pending, progres fokus, mood, status logbook) dalam 1 kueri agregasi cepat |
| `list_wallets` / `upsert_wallet` | Keuangan | Ambil daftar dompet + saldo terhitung; tambah/ubah/arsipkan dompet |
| `create_transaction` / `list_transactions` | Keuangan | Catat pemasukan/pengeluaran/transfer & riwayat terfilter per bulan |
| `upsert_saving_goal` / `allocate_saving_goal` | Keuangan | Kelola target tabungan (*sinking funds*) |
| `list_personal_items` / `upsert_personal_item` | Barang | Ambil & simpan daftar Wishlist atau Declutter beserta `item_links` |
| `complete_item_with_finance` | Barang | Transaksi atomik SQLite: tandai barang selesai (`buy`/`sell`) sekaligus buat entri di `transactions` |
| `save_item_photo` | Barang | Kompres & simpan foto lokal ke `media/items/*.webp`, kembalikan *relative path* |
| `save_focus_session` / `get_focus_stats` | Fokus | Simpan sesi Pomodoro/Stopwatch & agregasi harian/mingguan |
| `upsert_daily_logbook` / `list_logbooks_by_month` | Logbook | Simpan/perbarui logbook hari ini (`ON CONFLICT(log_date)`) & ambil arsip bulanan |
| `run_daily_auto_backup` | Sistem | Menjalankan `VACUUM INTO` harian + rotasi otomatis 7 file terbaru |
| `export_backup_zip` / `import_backup_zip` | Sistem | Ekspor/impor arsip `.zip` berisi `life_os.db` + folder `media/` |

---

## 6. Key Design Decisions

- **Tauri v2 Mobile dibanding Flutter/Pure-Rust UI:** Memungkinkan satu basis kode untuk Android & Desktop, memanfaatkan kekuatan ekosistem React Three Fiber untuk 3D interaktif sekaligus menjaga logika data dan SQLite tetap aman & cepat di Rust.
- **`rusqlite` (Bundled) dibanding SQLx/ORM berat:** Lebih ringan saat dikompilasi untuk target ARM64 Android, tidak butuh *runtime* async tambahan hanya untuk SQLite lokal, dan menjamin versi SQLite identik di semua perangkat Android.
- **Integer Rupiah (`INTEGER` / `i64`) dibanding `REAL` / `f64`:** Menghilangkan galat pembulatan *floating-point* pada kalkulasi saldo, transfer, dan target tabungan.
- **UUIDv7 sebagai Primary Key:** Tetap berurutan secara kronologis seperti *auto-increment*, namun bebas bentrok ID jika kelak aplikasi mendukung sinkronisasi multi-perangkat.
- **Geometri Prosedural Lebih Dulu, Swap `.glb` Belakangan:** Komponen `InteractiveGroup` di `DeskDiorama.tsx` memisahkan logika interaksi/data dari bentuk *mesh*, sehingga sistem bisa diuji tuntas sebelum aset final dari Blender selesai.

---

## 7. Constraints & Rules

1. **Offline-First Boot & Online-Ready** — Aplikasi tidak boleh bergantung pada CDN eksternal untuk boot inti (font, ikon, HDRI, Draco); semua aset inti dibundel lokal agar selalu jalan di Mode Pesawat, sambil mengizinkan akses *online* terkontrol (link toko eksternal & kesiapan sinkronisasi opsional) ketika perangkat terhubung.
2. **On-Demand 3D Rendering** — `<Canvas>` wajib menggunakan `frameloop="demand"` dan DPR maksimal `1.75` agar baterai HP awet.
3. **Atomicity pada Integrasi Lintas Modul** — Pengubahan status barang wishlist/declutter yang memicu pencatatan transaksi keuangan wajib dibungkus dalam satu transaksi SQLite agar tidak terjadi data setengah tersimpan.
4. **Media di Filesystem, Bukan BLOB** — Foto barang hanya disimpan sebagai file `.webp` di direktori data aplikasi agar `life_os.db` tetap kecil dan cepat di-backup.
