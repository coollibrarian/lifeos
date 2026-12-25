# DESIGN — LifeOS

> Panduan sistem desain UI/UX (*Design System*) untuk antarmuka 2D minimalis dan Diorama 3D bergaya *claymation* pada **LifeOS**.

> **Version:** v1.0.0
> **Last Updated:** 2026-12-25

---

## 1. Design Philosophy

- **Warm Minimalist 2D + Tactile 3D Claymation:** Menghindari estetika generik neon/glassmorphism berlebihan. Menggabungkan permukaan hangat (krem kertas & hijau hutan) dengan objek 3D *matte* bersudut membulat (*rounded clay*) yang terasa ramah dan tenang saat dibuka setiap hari.
- **Mobile-First & Thumb-Friendly:** Seluruh aksi utama (navigasi tab bawah, *bottom sheet*, tombol tambah transaksi/wishlist) berada di zona jangkauan ibu jari pada layar HP 6–6,7 inci.
- **Glanceable Hierarchy:** Area atas (35–40% layar) menyajikan ringkasan visual emosional melalui diorama 3D; area bawah menyajikan angka pasti yang tajam, kontras tinggi, dan mudah dipindai dalam 2 detik.

---

## 2. Color System

Seluruh token warna didefinisikan sebagai variabel CSS di `src/index.css` (jangan meng-hardcode hex secara sembarangan di komponen):

- **Brand & Surface Colors (Warm Cream & Forest Green):**
  - `--bg-canvas`: `#faf8f5` (Latar utama halaman)
  - `--bg-surface`: `#ffffff` (Permukaan kartu & *bottom sheet*)
  - `--bg-diorama-top`: `#ede6da` -> `--bg-diorama-bottom`: `#f8f5ef` (Gradasi latar Hero 3D)
  - `--desk-clay`: `#f5ede0` (Meja kerja 3D)
  - `--brand-primary`: `#2f5d50` (Forest Green — *desk mat* 3D, tombol utama, indikator tab aktif)
  - `--brand-accent`: `#e07a5f` (Terracotta/Coral — kap lampu fokus, pita kotak wishlist, aksen sekunder)
- **Semantic Colors:**
  - `--color-success`: `#10b981` / `#22c55e` (Pemasukan, balok tabungan, lencana logbook selesai)
  - `--color-warning`: `#eab308` / `#f59e0b` (Koin emas, tag prioritas tinggi wishlist, pita pembatas)
  - `--color-danger`: `#ef4444` (Pengeluaran, aksi buang/hapus)
  - `--color-info`: `#3b82f6` (Sampul logbook terisi, status proses)
- **Text & Border Neutrals:**
  - `--text-primary`: `#1e293b` (Slate 800)
  - `--text-secondary`: `#64748b` (Slate 500)
  - `--border-subtle`: `#e7e5e4` (Stone 200)
- **Dynamic 3D Mood Lighting Palettes (`mood_score` 1–5):**
  - Skor 1: Key `#c7d2fe` / Hemi `#e0e7ff` (Sejuk menenangkan)
  - Skor 2: Key `#dbeafe` / Hemi `#f1f5f9` (Tenang netral dingin)
  - Skor 3: Key `#fff7ed` / Hemi `#fef3c7` (Netral hangat — *default*)
  - Skor 4: Key `#ffedd5` / Hemi `#fde68a` (Hangat produktif)
  - Skor 5: Key `#fef08a` / Hemi `#fed7aa` (Cerah penuh energi)

---

## 3. Typography

- **Primary Font:** `Plus Jakarta Sans` (dibundel 100% lokal via `@fontsource/plus-jakarta-sans` bobot 400, 500, 600, 700).
- **Numeric Rule:** Wajib aktifkan `font-variant-numeric: tabular-nums` (`tabular-nums`) pada semua nominal Rupiah, hitungan mundur timer Pomodoro, dan persentase progres agar angka tidak bergeser saat berubah.

| Level | Ukuran / Line-Height | Bobot | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Display / Hero Stat** | `24px / 30px` | `700` (Bold) | Total saldo, timer fokus aktif (`25:00`) |
| **H1 (Page Title)** | `20px / 28px` | `700` (Bold) | Judul halaman modul |
| **H2 (Section / Sheet)** | `16px / 22px` | `600` (SemiBold) | Judul kartu, header *bottom sheet* |
| **Body** | `14px / 20px` | `400–500` | Nama barang, catatan transaksi, isi logbook |
| **Caption / Pill** | `12px / 16px` | `500` (Medium) | Label status, tag prioritas, tanggal |
| **Micro Hint** | `11px / 14px` | `500` (Medium) | Petunjuk gestur 3D, label navigasi bawah |

---

## 4. Layout System

- **Grid & Breakpoints (Mobile-First):**

| Target | Lebar Layar | Layout |
| :--- | :--- | :--- |
| **Mobile (Utama)** | `< 640px` (Optimal `360px–430px`) | 1 kolom penuh, Bottom Navigation Bar (5 tab), *Bottom Sheet* untuk input |
| **Tablet / Desktop** | `>= 640px` | Kontainer terpusat `max-w-md` (448px) atau 2 kolom ringan (Diorama kiri, panel kanan) |

- **Page Structure (Dashboard "Hari Ini"):**

```text
+-----------------------------------+
|  [HeroCanvas3D — 38vh / min 260]  |
|   (Meja 3D Claymation Interaktif) |
|   [Hint: Ketuk objek • Geser]     |
+-----------------------------------+
|  [Pill Saldo] [Pill Fokus]        |  <- 2D Floating Summary Bar
|  [Pill Wishlist] [Pill Logbook]   |
+-----------------------------------+
|  Quick Action / Bottom Sheet      |  <- Muncul saat objek 3D diketuk
|  (Transaksi / Link Toko / Timer)  |
+-----------------------------------+
|  [Beranda][Uang][Barang][Fokus][Log] <- Fixed Bottom Nav (safe-area)
+-----------------------------------+
```

---

## 5. Component Design Standards

- **Buttons:**
  - Radius `rounded-xl` (`12px`) atau `rounded-full` untuk pill/FAB; tinggi minimal `44px` untuk target sentuh nyaman.
  - Primary: Latar `--brand-primary` (`#2f5d50`), teks putih, efek tekan `active:scale-[0.98]`.
  - Store Link Button (Wishlist): Ikon tautan eksternal (`ExternalLink`), label nama toko + harga perbandingan, kontras jelas agar langsung teridentifikasi dapat diketuk.
- **Cards:**
  - Latar putih (`#ffffff`), radius `rounded-2xl` (`16px`), border tipis `1px solid #e7e5e4`, bayangan sangat halus (`shadow-sm`).
- **Bottom Sheets (Aksi Cepat):**
  - Muncul dari bawah dengan *drag handle* kecil di tengah atas, radius atas `rounded-t-3xl`, latar belakang *backdrop* redup tipis.
- **Forms:**
  - Input angka Rupiah menampilkan awalan `Rp` permanen dan `inputMode="numeric"`.
  - Validasi *inline* langsung di bawah *field* dengan pesan ringkas Bahasa Indonesia (misal: *"URL toko harus diawali http:// atau https://"*).
- **3D Clay Material Standard:**
  - Gunakan material *matte* seragam (`roughness: 0.78`, `metalness: 0.04`) kecuali elemen logam seperti koin (`roughness: 0.55`, `metalness: 0.18`).
  - Gunakan *blob shadows* (lingkaran gelap `opacity: 0.14`) atau *baked AO* dari Blender, bukan *real-time shadow map*.

---

## 6. Animation & Interactions

- **UI 2D Transitions:** Standar `180ms–220ms ease-out` untuk buka/tutup *bottom sheet*, perpindahan tab, dan efek tekan tombol.
- **3D Interactions:**
  - Efek *pop/scale* halus (`1.0` -> `1.09`) saat objek meja dipilih, diinterpolasi via `THREE.MathUtils.lerp` dalam mode `frameloop="demand"`.
  - Sudut kamera *OrbitControls* dibatasi aman: Azimuth `-0.45` s/d `+0.45` rad (±25°), Polar `0.75` s/d `1.25` rad, tanpa *zoom* dan tanpa *pan*.
  - *Tap vs Drag Guard*: Abaikan klik jika pergeseran pointer `e.delta > 6px`.
- **Loading & Fallback States:**
  - Skeleton shimmer netral (`bg-stone-200/70 animate-pulse`) saat memuat data SQLite pertama kali.
  - Fallback kartu 2D ramah jika konteks WebGL perangkat hilang (`webglcontextlost`).
