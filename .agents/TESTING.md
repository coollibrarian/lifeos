# TESTING — LifeOS

> Panduan pengujian otomatis dan manual untuk menjamin integritas data keuangan, keandalan integrasi wishlist-keuangan, performa 3D mobile, serta kesiapan mode *offline* dan *online*.

> **Version:** v1.0.0
> **Last Updated:** 2026-12-25

---

## 1. Testing Strategy

- **Rust Backend Unit & DB Tests:** `cargo test` dengan SQLite *in-memory* (`rusqlite::Connection::open_in_memory()`). Fokus utama karena seluruh logika finansial, migrasi, dan transaksi atomik berada di Rust.
- **Frontend Unit Tests:** `Vitest` untuk fungsi murni (format Rupiah, hitung hari *cooling-off* wishlist, validasi URL toko, kalkulasi rasio Hero 3D).
- **Manual Device & Offline QA:** Pengujian fisik langsung di Android (Redmi Note 13 Pro 5G) dalam **Mode Pesawat** untuk memverifikasi rendering WebGL, gestur sentuh, dan ketahanan baterai.
- **Coverage Target:** Minimal **85%** untuk logika bisnis Rust (`commands/`, `db/`) dan **80%** untuk `src/utils/`. Tidak perlu menulis unit test untuk komponen UI presentasional sederhana.

---

## 2. File Structure & Naming

- **Rust:** Modul `#[cfg(test)] mod tests` di bagian bawah file terkait (misal `src-tauri/src/commands/finance.rs`), atau folder `src-tauri/tests/` untuk pengujian integrasi lintas modul.
- **TypeScript:** File `*.test.ts` diletakkan berdampingan dengan file sumbernya (contoh: `src/utils/format.test.ts`, `src/features/items/utils.test.ts`).

---

## 3. Unit Tests

- **Fokus Frontend (Vitest):**
  - Formatting Rupiah (`formatIdr(450000)` -> `"Rp 450.000"`).
  - Validasi URL toko (`isValidStoreUrl("https://tokopedia.com/...")` -> `true`; `javascript:alert(1)` -> `false`).
  - Perhitungan hari tunggu (*cooling-off*) barang wishlist.
  - Clamping rasio Hero 3D (`budgetHealthRatio`, `focusProgressRatio` selalu di `0.0..=1.0`).
- **Contoh Format Test (Vitest):**
  ```ts
  import { describe, expect, it } from 'vitest';
  import { isValidStoreUrl } from './url';

  describe('isValidStoreUrl', () => {
    it('accepts valid http and https marketplace URLs', () => {
      expect(isValidStoreUrl('https://shopee.co.id/product/123')).toBe(true);
    });

    it('rejects dangerous non-http URL schemes', () => {
      expect(isValidStoreUrl('javascript:alert(1)')).toBe(false);
      expect(isValidStoreUrl('file:///etc/passwd')).toBe(false);
    });
  });
  ```

---

## 4. Integration Tests (Rust + In-Memory SQLite)

- **Fokus Pengujian Wajib di Rust (`cargo test`):**
  1. **Schema Migration Test:** Pastikan `0001_init.sql` berjalan bersih dari nol dan *idempotent* jika dijalankan ulang.
  2. **Wallet Balance & Transfer Math:** Verifikasi saldo awal + pemasukan - pengeluaran + transfer masuk - transfer keluar menghasilkan angka integer eksak tanpa selisih 1 Rupiah pun.
  3. **Atomic Wishlist Purchase (`complete_item_with_finance`):** Verifikasi bahwa saat barang wishlist diselesaikan dengan opsi catat ke keuangan, status `personal_items` berubah ke `completed`, `transaction_id` terisi, dan saldo dompet berkurang secara atomik (jika gagal di tengah, seluruh perubahan *rollback*).
  4. **Declutter Sale -> Income:** Verifikasi barang `declutter` bertipe `sell` dapat mencatat pemasukan ke dompet terpilih.
  5. **Cascade Delete `item_links`:** Menghapus `personal_items` otomatis menghapus seluruh link toko terkait.
  6. **Dashboard Aggregation (`get_dashboard_hero_state`):** Verifikasi nilai `pendingDeclutterCount == 0` saat semua barang declutter selesai, `hasLogbookToday` akurat per tanggal lokal, dan `focusProgressRatio` dihitung benar terhadap `daily_target_minutes`.
  7. **Backup & Restore Integrity:** Uji `VACUUM INTO` dan ekstraksi `.zip` (termasuk pengujian penolakan *Zip Slip* path `../evil.txt`).

---

## 5. End-to-End & Physical Device QA Checklist

Sebelum merilis tag versi APK baru, jalankan daftar uji manual berikut di HP Android:

- [ ] **Airplane Mode Boot Test:** Nyalakan Mode Pesawat, tutup paksa aplikasi, lalu buka kembali. Pastikan font, ikon, dan Diorama 3D tampil utuh tanpa error jaringan.
- [ ] **3D Touch & Orbit Test:** Geser jari untuk memutar meja 3D (±25°); pastikan tidak memicu klik objek. Ketuk masing-masing dari 5 objek (Koin, Paket Wishlist, Kardus Declutter, Lampu Fokus, Buku Logbook) dan pastikan *bottom sheet* yang tepat terbuka.
- [ ] **Dynamic Visual Sync:** Selesaikan semua barang Declutter -> pastikan kardus 3D menghilang dari meja. Tambah sesi fokus -> pastikan lampu meja menyala lebih terang.
- [ ] **Store Link Opener (Online):** Matikan Mode Pesawat, ketuk barang wishlist -> pastikan link toko terbuka di browser/aplikasi marketplace eksternal (bukan menimpa layar aplikasi).
- [ ] **Export/Import Round-Trip:** Ekspor backup `.zip`, hapus data/reinstall, impor kembali `.zip` -> pastikan seluruh transaksi, wishlist, foto lokal, dan logbook kembali utuh.

---

## 6. Mocking & Test Data

- **Rust Test Fixtures:** Buat fungsi *helper* `setup_test_db() -> Connection` di `src-tauri/src/db/mod.rs` (di balik `#[cfg(test)]`) yang membuat database SQLite *in-memory*, mengaktifkan `PRAGMA foreign_keys = ON`, menjalankan `0001_init.sql`, dan menyisipkan data *seed* minimal (1 dompet Tunai, 1 kategori, 1 topik fokus).
- **Frontend Mocking:** Buat *mock* state `MOCK_DASHBOARD_HERO_STATE` di `src/features/dashboard/` agar antarmuka 3D dan *bottom sheet* dapat diuji penuh saat menjalankan `npm run dev` di browser biasa tanpa proses Tauri.
