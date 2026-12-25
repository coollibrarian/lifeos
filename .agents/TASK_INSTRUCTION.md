# TASK INSTRUCTION — LifeOS

> Panduan implementasi bertahap (*step-by-step checklist*) untuk AI Agent maupun developer saat membangun **LifeOS** dari nol hingga rilis APK Android.

> **Purpose:** Step-by-step implementation guide.
> **Last Updated:** 2026-12-25

---

## 0. Prerequisite Reading

**WAJIB BACA sebelum menulis kode satu baris pun:**

1. `AGENTS.md` (Aturan koding, larangan mutlak, dan standar *offline-first*)
2. `.agents/ARCHITECTURE.md` (Struktur folder, skema SQLite, dan kontrak IPC)
3. `.agents/DESIGN.md` (Palet warna, tipografi lokal, dan standar 3D *claymation*)
4. `.agents/PRD.md` (Ruang lingkup fitur & prioritas fase rilis)

---

## Phase 1: Project Initialization & Offline-First / Online-Ready Foundation

- [x] **Task 1.1:** Inisialisasi proyek Tauri v2 + React + TypeScript + Vite (`npm create tauri-app@latest`), pastikan memakai `npm`.
- [x] **Task 1.2:** Pasang dependensi frontend lokal: Tailwind CSS, `lucide-react`, `@fontsource/plus-jakarta-sans`, `clsx`, `tailwind-merge`, `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`.
- [x] **Task 1.3:** Konfigurasi `src-tauri/Cargo.toml` dengan `rusqlite = { version = "0.32", features = ["bundled"] }`, `serde`, `serde_json`, `uuid` (fitur `v7`), `chrono`, `thiserror`, `zip`, dan `tauri-plugin-opener = "2"`.
- [x] **Task 1.4:** Konfigurasi `src-tauri/capabilities/default.json` (aktifkan `opener:allow-open-url` khusus `http://**` dan `https://**`) serta CSP ketat yang mendukung *offline-first* dan akses HTTPS *online* terkontrol di `tauri.conf.json`.
- [x] **Task 1.5:** Buat struktur folder `src/` dan `src-tauri/src/` persis seperti `.agents/ARCHITECTURE.md`.
- [x] **Task 1.6:** Implementasikan `src-tauri/migrations/0001_init.sql`, `src-tauri/src/error.rs`, `src-tauri/src/db/mod.rs` (pakai `app_data_dir()` + `WAL mode` + `PRAGMA foreign_keys = ON`), `src-tauri/src/db/migrate.rs`, dan registrasi di `src-tauri/src/lib.rs` dengan `#[cfg_attr(mobile, tauri::mobile_entry_point)]`.

---

## Phase 2: Core Shell & Interactive 3D Hero Dashboard

- [x] **Task 2.1:** Buat kontrak tipe TypeScript (`src/types/`) dan pembungkus IPC (`src/lib/tauri.ts`) termasuk helper `openStoreUrl()` dengan validasi `http/https`.
- [x] **Task 2.2:** Bangun *shell* aplikasi mobile-first (`App.tsx`) dengan 5 tab Bottom Navigation Bar (Beranda, Keuangan, Barang, Fokus, Logbook) + komponen UI dasar (`BottomSheet`, `Card`, `Button`, `Toast`).
- [x] **Task 2.3:** Implementasikan `HeroCanvas3D.tsx` (`frameloop="demand"`, `dpr={[1, 1.75]}`, fallback `webglcontextlost`, kontrol kamera terbatas ±25°) dan `DeskDiorama.tsx` (geometri prosedural *clay* untuk 5 objek interaktif: Keuangan, Wishlist, Declutter, Fokus, Logbook).
- [x] **Task 2.4:** Implementasikan command Rust `get_dashboard_hero_state` dan sambungkan ke `DashboardPage` + *Floating Summary Bar* + *Quick Action Bottom Sheet*.

---

## Phase 3: MVP Business Modules (Keuangan & Manajemen Barang)

- [x] **Task 3.1 (Keuangan — Backend & UI):** Implementasikan CRUD `wallets`, `finance_categories`, `transactions` (income/expense/transfer dalam integer Rupiah), dan `saving_goals` (*sinking funds*).
- [x] **Task 3.2 (Keuangan — Quick Action):** Buat *Bottom Sheet* input transaksi cepat (2–3 ketukan) yang terbuka langsung saat tumpukan koin 3D diketuk.
- [x] **Task 3.3 (Manajemen Barang — Backend):** Implementasikan CRUD `personal_items` + `item_links` (multi-toko), penyimpanan foto lokal `.webp` (`save_item_photo`), dan command atomik `complete_item_with_finance`.
- [x] **Task 3.4 (Manajemen Barang — UI):** Bangun halaman dua tab:
  - **Tab Wishlist:** Kartu barang, indikator hari *cooling-off*, daftar link toko perbandingan harga (ketuk langsung buka via `tauri-plugin-opener`), tautan ke `saving_goals`, dan tombol 1-ketuk "Sudah Dibeli -> Catat Keuangan".
  - **Tab Declutter:** Filter `Buang`/`Hibah`/`Jual`, catatan penerima/tujuan, dan opsi catat pemasukan jika terjual.
- [x] **Task 3.5 (Offline Backup & Restore):** Implementasikan `run_daily_auto_backup` (`VACUUM INTO`, rotasi 7 hari) dan `export_backup_zip` / `import_backup_zip` (dengan proteksi *Zip Slip*) di menu Pengaturan.

---

## Phase 4: Productivity & Reflection Modules (v0.2)

- [x] **Task 4.1 (Pelacak Fokus):** Implementasikan CRUD `focus_topics` & `focus_sessions`, timer Pomodoro/Stopwatch + catatan sesi, serta pembaruan intensitas lampu meja 3D secara langsung.
- [x] **Task 4.2 (Logbook Harian):** Implementasikan `upsert_daily_logbook` (Aktivitas, Pelajaran, Kendala, Mood 1–5, Energi 1–5), arsip kalender bulanan, dan sinkronisasi palet cahaya Diorama 3D dengan `mood_score`.
- [ ] **Task 4.3 (Opsional v0.2):** Tambahkan migrasi `0002_habits_quick_capture.sql` untuk modul **Habit Tracker Minimalis** dan **Quick Capture**.

---

## Phase 5: Testing, Cloud APK CI/CD & Polish

- [x] **Task 5.1:** Tulis unit test Rust (`cargo test`) menggunakan SQLite *in-memory* untuk saldo dompet, transaksi atomik wishlist->keuangan, agregasi dashboard, dan backup/restore.
- [x] **Task 5.2:** Tulis unit test frontend (Vitest) untuk format IDR, validasi URL toko, dan kalkulasi *cooling-off*.
- [x] **Task 5.3:** Siapkan `.github/workflows/android-build.yml` untuk *build* APK `aarch64` otomatis di GitHub Actions (dengan caching Cargo & artifact upload).
- [ ] **Task 5.4:** Uji APK fisik di Android dalam **Mode Pesawat**, verifikasi sentuhan 3D, buka link marketplace saat online, dan *round-trip* backup `.zip`.

---

**Code Generation Rules Reminder:**

1. Selalu gunakan TypeScript `strict: true` (dilarang memakai `any`) dan `Result<T, AppError>` di Rust.
2. Dilarang memakai CDN eksternal untuk aset boot inti (font, HDRI, Draco, ikon) — aplikasi wajib dapat berjalan baik *offline* (Mode Pesawat) maupun *online*.
3. Nominal Rupiah wajib `INTEGER` (`i64`), *primary key* wajib `UUIDv7`, dan seluruh mutasi lintas tabel wajib dibungkus transaksi SQLite.
4. Kanvas 3D wajib `frameloop="demand"`, `dpr={[1, 1.75]}`, dan memiliki *tap-vs-drag guard* (`e.delta > 6`).
