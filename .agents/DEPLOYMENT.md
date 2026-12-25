# DEPLOYMENT — LifeOS

> Panduan infrastruktur *build*, rilis APK Android otomatis di *cloud*, migrasi database lokal, dan prosedur *rollback* untuk aplikasi mobile *offline-first* **LifeOS**.

> **Version:** v1.0.0
> **Last Updated:** 2026-12-25

---

## 1. Deployment Architecture

Karena LifeOS adalah aplikasi **offline-first yang juga siap online** tanpa server *backend* wajib untuk MVP, "deployment" berfokus pada **kompilasi biner Android (`.apk`) secara otomatis di cloud** lalu distribusi/instalasi ke perangkat pribadi (misalnya via GitHub Releases / Artifacts):

- **Local Development:** Vite Dev Server (`npm run dev`) untuk iterasi UI & 3D super ringan, plus `cargo test` untuk menguji logika Rust/SQLite tanpa perlu menjalankan emulator Android berat.
- **Cloud Build Engine:** **GitHub Actions** (`ubuntu-latest`) menangani kompilasi Rust cross-compile (`aarch64-linux-android`), Android SDK/NDK, dan Gradle build.
- **Distribution Target:** File `.apk` (arm64-v8a) diunduh dari GitHub Actions Artifacts atau GitHub Releases lalu diinstal langsung ke HP Android pribadi (misalnya Redmi Note 13 Pro 5G).

---

## 2. Environment Setup (GitHub Actions Secrets)

Tidak ada *environment variable* server/database untuk *runtime*. Untuk *release build* APK bertanda tangan (*signed APK*), siapkan *Repository Secrets* berikut di GitHub (TANPA pernah menaruh nilainya di kode):

- `ANDROID_KEYSTORE_BASE64`: File `.jks` / `.keystore` yang di-encode ke Base64.
- `ANDROID_KEYSTORE_PASSWORD`: Kata sandi keystore.
- `ANDROID_KEY_ALIAS`: Nama alias kunci rilis.
- `ANDROID_KEY_PASSWORD`: Kata sandi alias kunci.

*(Untuk pengujian internal awal/MVP v0.1, dapat menggunakan debug/unsigned APK terlebih dahulu sebelum mengaktifkan release signing.)*

---

## 3. Build & Release Steps

### Prerequisites (Sekali di Awal Proyek)
1. Pastikan `src-tauri/tauri.conf.json` sudah memiliki `identifier` unik (contoh: `com.dimas.lifeos`).
2. Pastikan direktori Android telah diinisialisasi (`npm run tauri android init`) dan konfigurasi yang relevan sudah masuk ke repositori (atau digenerate otomatis di CI).
3. Verifikasi semua aset (font, ikon, Draco, model `.glb`) berada di lokal tanpa URL eksternal.

### Commands Lokal Sebelum Push
```bash
npm run lint
npm run test
npm run build
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## 4. Database Migrations (On-Device)

Karena database berada di masing-masing HP pengguna, migrasi dijalankan **otomatis oleh aplikasi Rust saat startup** (`src-tauri/src/db/migrate.rs`):

- Gunakan tabel internal `schema_migrations` atau `PRAGMA user_version` untuk melacak versi skema terakhir di perangkat.
- File migrasi bersifat **append-only** (`0001_init.sql`, `0002_habits_quick_capture.sql`, dst.) dan disematkan ke biner menggunakan `include_str!(...)`.
- **Prosedur Aman Sebelum Migrasi:** Sebelum menjalankan skrip migrasi versi baru pada perangkat yang sudah memiliki data, Rust WAJIB membuat salinan pengaman otomatis via `VACUUM INTO 'backups/pre_migration_vX.db'` agar data tetap bisa diselamatkan jika migrasi gagal.

---

## 5. CI/CD Pipeline (`.github/workflows/android-build.yml`)

Alur otomatis yang berjalan saat *push* ke branch `main`, pembuatan tag `v*`, atau pemicu manual (`workflow_dispatch`):

1. **Quality Gate Job:**
   - Install dependensi Node (`npm ci`), jalankan `npm run lint`, `npm run test`, dan `npm run build`.
   - Jalankan `cargo clippy` dan `cargo test` untuk memastikan skema & logika Rust lulus 100%.
2. **Android APK Build Job (`ubuntu-latest`):**
   - Setup Java 17, Android SDK/NDK, Rust toolchain + target `aarch64-linux-android`.
   - Cache direktori `~/.cargo` dan `src-tauri/target` agar *build* berikutnya jauh lebih cepat (dari ~15 menit turun ke ~3–5 menit).
   - Jalankan `npx tauri android build --apk --target aarch64` (fokus `aarch64` saja untuk mempercepat kompilasi bagi HP Android 64-bit modern).
   - Unggah file `.apk` hasil kompilasi ke **GitHub Actions Artifacts** (dan otomatis lampirkan ke **GitHub Releases** jika dipicu oleh tag versi seperti `v0.1.0`).

---

## 6. Rollback Procedure

Karena rilis berupa APK di perangkat pribadi:
1. **Sebelum Instalasi Versi Baru:** Selalu lakukan 1-ketukan **Export Backup (.zip)** dari menu Pengaturan aplikasi.
2. **Jika Versi Baru Bermasalah (Crash / Bug Kritis):**
   - Copot pemasangan (*uninstall*) APK versi bermasalah.
   - Unduh dan instal ulang APK versi stabil sebelumnya dari **GitHub Releases**.
   - Jalankan **Import Backup (.zip)** (atau pulihkan file `pre_migration_vX.db`) untuk mengembalikan seluruh database dan foto lokal secara utuh.
