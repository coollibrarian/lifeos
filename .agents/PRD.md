# PRD — LifeOS

> Dokumen ini berfokus pada "Apa" yang dibangun, "Mengapa" fitur tersebut dipilih, dan "Untuk Siapa" aplikasi ini dirancang.

> **Version:** v1.0.0-dev
> **Last Updated:** 2026-12-25
> **Status:** Approved (Brainstorming Finalized)
> **Author:** Muhammad Dimas Alfathir

---

## 1. Executive Summary

**LifeOS** adalah aplikasi pribadi manajemen hidup berbasis **Rust + Tauri v2** yang dirancang **offline-first namun tetap mendukung akses online** saat perangkat terhubung ke internet. Aplikasi ini menyatukan empat pilar pengelolaan diri—**Manajemen Keuangan**, **Manajemen Barang (Wishlist & Declutter)**, **Pelacak Fokus Belajar**, dan **Logbook Harian**—ke dalam satu antarmuka berkarakter **Hero 3D Diorama Interaktif** bergaya *claymation* minimalis yang bereaksi langsung terhadap data harian.

- **Vision Statement:** Menjadi ruang kendali hidup pribadi yang cepat, privat tanpa ketergantungan *cloud*, menyenangkan secara visual melalui diorama 3D yang hidup, serta menjaga disiplin finansial, barang fisik, fokus belajar, dan refleksi harian.
- **Product Objectives:**

| Tujuan Utama | Deskripsi | Metrik Keberhasilan |
| :--- | :--- | :--- |
| **Pencatatan Tanpa Hambatan** | Input transaksi harian, barang wishlist, atau logbook dilakukan dalam 2–3 ketukan | Waktu catat transaksi < 10 detik |
| **Offline & Online Ready** | Seluruh data inti, font, ikon, dan aset 3D tersimpan lokal agar selalu jalan di Mode Pesawat, serta siap terhubung online (buka link toko, sinkronisasi/backup cloud opsional) saat ada internet | Berjalan normal baik saat *offline* (Mode Pesawat) maupun *online* |
| **Kendali Belanja & Ruang** | Menghubungkan wishlist barang dan link toko dengan tabungan (*sinking funds*) serta daftar declutter | 100% pembelian dari wishlist dapat tercatat otomatis ke keuangan dalam 1 ketukan |
| **Konsistensi Belajar & Refleksi** | Melacak target durasi fokus harian (misal 3 jam/hari) dan logbook terstruktur harian | Progres fokus dan status logbook terlihat instan di Hero 3D |
| **Ringan & Hemat Baterai** | Kanvas 3D mobile tidak membebani GPU saat layar diam | Beban GPU 0% saat idle (`frameloop="demand"`), APK ringan |

---

## 2. Target Users & Personas

- **Primary Persona — Pengguna Pribadi (Pekerja Muda / Pembelajar Mandiri):**
  - **Profil:** Memiliki rutinitas kerja harian dengan perjalanan komuter, target tabungan barang tertentu (misalnya *upgrade* perangkat kerja), jadwal belajar mandiri terukur (misal 3 jam/hari), serta kebutuhan mendokumentasikan aktivitas dan refleksi harian.
  - **Kebutuhan Utama:** Satu aplikasi privat tanpa biaya langganan, tidak butuh login akun *cloud*, ringan di Android, mampu menyimpan link toko barang incaran agar tidak lupa/impulsif, mendata barang tidak terpakai untuk dihibahkan/dibuang/dijual, serta menjaga konsistensi belajar.
  - **Hak Akses:** Kepemilikan penuh (*single-user local owner*) atas database SQLite dan file cadangan `.zip`/JSON.

---

## 3. Feature Specifications

### 3.1 Dashboard "Hari Ini" — Hero 3D Diorama Interaktif

- **Deskripsi:** Bagian atas layar (35–40% tinggi layar) menampilkan Mini Diorama Meja Kerja 3D isometrik bergaya *claymation* yang merespons data SQLite secara *real-time*. Bagian bawah menampilkan 2D *Floating Summary Bar* dan *Bottom Sheet* aksi cepat.
- **Pemetaan Interaksi 3D:**
  - **Tumpukan Koin & Balok Tabungan (Keuangan):** Jumlah koin (1–7 keping) mencerminkan rasio kesehatan anggaran; ketuk untuk membuka *Quick Expense/Income*.
  - **Kotak Paket Berpita + Tag Prioritas (Wishlist):** Menampilkan tag prioritas jika ada wishlist prioritas tinggi; ketuk untuk membuka daftar wishlist & tombol langsung ke toko.
  - **Kardus Declutter (Sudut Meja):** Muncul saat ada barang *pending* buang/hibah/jual, dan otomatis menghilang saat daftar kosong (0 barang).
  - **Lampu Meja (Fokus):** Intensitas cahaya dan pendar bohlam bertambah seiring progres menit fokus terhadap target harian; ketuk untuk membuka timer.
  - **Buku Jurnal + Pena + Pencahayaan Ruangan (Logbook):** Warna sampul & lencana hijau menandai logbook hari ini sudah diisi; warna cahaya diorama mengikuti `mood_score` (1–5).
- **User Stories:**

| ID | User Story | Priority |
| :--- | :--- | :--- |
| US-01 | Sebagai pengguna, saya ingin melihat kondisi keuangan, wishlist/declutter, fokus, dan logbook hari ini lewat diorama 3D begitu membuka aplikasi. | High |
| US-02 | Sebagai pengguna, saya ingin mengetuk objek di meja 3D untuk langsung membuka panel aksi cepat modul terkait. | High |
| US-03 | Sebagai pengguna, saya ingin memutar sudut pandang meja 3D secara halus dengan geseran jari tanpa tidak sengaja memicu klik objek. | Medium |

### 3.2 Modul 1 — Manajemen Keuangan (Cashflow & Sinking Funds)

- **Deskripsi:** Pencatatan pemasukan, pengeluaran, dan transfer antar dompet secara cepat, dipadukan dengan target tabungan khusus (*sinking funds*). Seluruh nominal disimpan dalam Rupiah utuh (`INTEGER`).
- **User Stories:**

| ID | User Story | Priority |
| :--- | :--- | :--- |
| US-04 | Sebagai pengguna, saya ingin memisahkan saldo berdasarkan dompet (Tunai, Rekening, E-Wallet, Investasi) dan mengarsipkan dompet lama. | High |
| US-05 | Sebagai pengguna, saya ingin mencatat pengeluaran/pemasukan/transfer dalam 2–3 ketukan beserta kategori dan catatan singkat. | High |
| US-06 | Sebagai pengguna, saya ingin membuat pos tabungan khusus (*saving goals* seperti dana *upgrade* laptop) dan memantau progresnya. | High |
| US-07 | Sebagai pengguna, saya ingin melihat ringkasan arus kas bulanan dan sisa anggaran mingguan. | Medium |

### 3.3 Modul 2 — Manajemen Barang (Wishlist & Declutter)

- **Deskripsi:** Menggantikan modul perpustakaan pribadi menjadi sistem manajemen arus keluar-masuk barang fisik yang terintegrasi langsung dengan Modul Keuangan. Terdiri dari dua tab: **Wishlist (Akan Dibeli)** dan **Declutter (Akan Dibuang / Dihibahkan / Dijual)**.
- **User Stories:**

| ID | User Story | Priority |
| :--- | :--- | :--- |
| US-08 | Sebagai pengguna, saya ingin menambahkan barang wishlist lengkap dengan estimasi harga, prioritas (`low`/`medium`/`high`), alasan beli, dan masa tunggu (*cooling-off*). | High |
| US-09 | Sebagai pengguna, saya ingin menempel satu atau beberapa link toko/marketplace per barang wishlist, dan langsung membuka halaman toko di HP saat barang/tombol diketuk. | High |
| US-10 | Sebagai pengguna, saya ingin menautkan barang wishlist mahal ke pos `saving_goals`, lalu mencatat pengeluarannya ke `transactions` dalam 1 ketukan saat status diubah ke "Sudah Dibeli". | High |
| US-11 | Sebagai pengguna, saya ingin mencatat daftar barang yang akan dibuang, dihibahkan, atau dijual beserta penerima/tujuan dan foto lokal opsional. | High |
| US-12 | Sebagai pengguna, saya ingin hasil penjualan barang declutter (`sell`) bisa langsung dicatat sebagai pemasukan di modul keuangan. | Medium |

### 3.4 Modul 3 — Pelacak Fokus & Jadwal Belajar

- **Deskripsi:** Timer Pomodoro, Stopwatch, dan input manual yang terikat pada topik fokus dengan target durasi harian yang dapat diatur (misalnya 180 menit/hari untuk belajar mandiri, koding, atau riset).
- **User Stories:**

| ID | User Story | Priority |
| :--- | :--- | :--- |
| US-13 | Sebagai pengguna, saya ingin membuat topik fokus beserta target menit harian masing-masing. | High |
| US-14 | Sebagai pengguna, saya ingin menjalankan timer Pomodoro/Stopwatch dan menyimpan catatan materi yang dipelajari saat sesi selesai. | High |
| US-15 | Sebagai pengguna, saya ingin melihat total menit fokus hari ini dan tren mingguan terhadap target. | Medium |

### 3.5 Modul 4 — Logbook & Refleksi Harian

- **Deskripsi:** Jurnal ringan 1 entri per hari (`UNIQUE log_date`) yang membutuhkan waktu ~2 menit untuk diisi, mencakup uraian aktivitas, pelajaran yang didapat, kendala, serta skor *mood* dan energi (1–5).
- **User Stories:**

| ID | User Story | Priority |
| :--- | :--- | :--- |
| US-16 | Sebagai pengguna, saya ingin mengisi logbook harian terstruktur (Aktivitas, Pelajaran, Kendala) beserta skor Mood & Energi. | High |
| US-17 | Sebagai pengguna, saya ingin menelusuri arsip logbook berdasarkan kalender bulanan untuk evaluasi diri. | Medium |

### 3.6 Backup, Restore & Keamanan Data Lokal

- **Deskripsi:** Mekanisme perlindungan data tanpa *cloud* melalui *auto-backup* harian (`VACUUM INTO`, rotasi 7 hari) dan ekspor/impor 1 ketukan (`.zip` berisi database + folder `media/`, atau JSON).
- **User Stories:**

| ID | User Story | Priority |
| :--- | :--- | :--- |
| US-18 | Sebagai pengguna, saya ingin aplikasi otomatis membuat cadangan lokal harian agar data aman dari korupsi file. | High |
| US-19 | Sebagai pengguna, saya ingin mengekspor dan mengimpor seluruh data (`.zip` / JSON) dalam 1 ketukan saat ganti HP atau memindahkan data ke laptop. | High |

---

## 4. Non-Functional Requirements

- **Offline-First & Online-Ready:** Seluruh fitur inti, aset 3D, font, dan ikon dibundel lokal sehingga aplikasi tetap berjalan penuh tanpa koneksi internet. Saat *online*, pengguna dapat mengakses fitur berbasis jaringan seperti membuka link toko di Wishlist via `tauri-plugin-opener`, serta siap diperluas untuk sinkronisasi cloud/backup jarak jauh opsional tanpa menghambat pengalaman *offline*.
- **Performance:**
  - *Cold start* aplikasi < 2 detik di Android kelas menengah.
  - Kueri `get_dashboard_hero_state` < 15 ms di SQLite lokal.
  - Render 3D memakai `frameloop="demand"` dan DPR maksimal `1.75` agar tidak memanaskan perangkat.
- **Reliability & Data Integrity:** SQLite dijalankan dalam `WAL mode` dengan `PRAGMA foreign_keys = ON`. Operasi lintas tabel (misalnya pembelian wishlist -> transaksi keuangan) wajib atomik (*database transaction*).
- **Portability:** Seluruh *primary key* memakai `UUIDv7` sehingga skema siap jika suatu hari ditambahkan sinkronisasi opsional ke *cloud*.

---

## 5. Release Phases

- **Phase 1 — MVP v0.1 (Fondasi + Hero 3D + Keuangan & Barang):**
  - Setup Tauri v2 + Rust + `rusqlite` (`bundled`) + migrasi `0001_init.sql`.
  - Dashboard Hero 3D prosedural (*claymation*) + 2D Summary Overlay.
  - Modul Keuangan (Dompet, Transaksi Cepat, Sinking Funds).
  - Modul Manajemen Barang (Wishlist + Link Toko via `tauri-plugin-opener`, Declutter, integrasi ke Keuangan).
  - Auto-backup lokal + Export/Import JSON/`.zip` + Workflow GitHub Actions Build APK.
- **Phase 2 — Produktivitas & Refleksi (v0.2):**
  - Modul Pelacak Fokus (Pomodoro, Stopwatch, target menit harian per topik).
  - Modul Logbook & Refleksi Harian (Aktivitas, Pelajaran, Kendala, Mood/Energi, arsip bulanan).
  - Modul Tambahan: **Habit Tracker Minimalis** (3–5 kebiasaan inti + kalender *heatmap*) & **Quick Capture** (kotak ide/tugas 1 ketukan).
- **Phase 3 — Poles, Keamanan & Aset 3D Final (v0.3):**
  - Penggantian geometri 3D prosedural ke aset Blender `.glb` (< 1 MB, baked AO).
  - Kunci aplikasi lokal (PIN / Biometrik Android).
  - Notifikasi pengingat lokal (waktu belajar, isi logbook malam, cek barang declutter).
  - Opsional: Sinkronisasi cadangan terenkripsi antar perangkat (HP <-> Desktop).

---

## 6. Assumptions & Constraints

- **Asumsi:**
  - Pengguna menjalankan aplikasi terutama di perangkat Android modern yang mendukung WebGL 2 di Android System WebView.
  - Pengguna mem-backup arsip `.zip` secara berkala ke penyimpanan eksternal/laptop bila mengganti perangkat.
- **Batasan:**
  - Proses kompilasi lokal Android NDK/Gradle berat untuk laptop berspesifikasi lawas; oleh karena itu *build* APK dikerjakan di *cloud* via GitHub Actions sementara pengembangan UI/logika dilakukan ringan secara lokal.
  - Tidak ada autentikasi akun atau server *backend* pada rilis MVP demi privasi maksimal dan biaya operasional Rp 0.
