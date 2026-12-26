# LifeOS

> An **offline-first, online-ready** personal life management app built with **Tauri v2**, **Rust**, **React 19**, **Three.js**, and **Recharts** — featuring an interactive 3D claymation desk diorama dashboard.

[![Release](https://img.shields.io/badge/release-v1.0.5-2f5d50?style=flat-square)](https://github.com/coollibrarian/lifeos/releases/tag/v1.0.5)
[![Platform](https://img.shields.io/badge/platform-Android%20%7C%20Desktop-334155?style=flat-square)](https://github.com/coollibrarian/lifeos/releases)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white)](https://tauri.app)
[![Offline First](https://img.shields.io/badge/data-100%25%20local%20SQLite-10b981?style=flat-square)](#privacy--offline-first-architecture)

---

## Overview

**LifeOS** unifies daily personal finance, mindful spending & decluttering, deep-work focus tracking, daily structured reflections, and a device-location clock/timer in a single fast, private application.

All core data lives locally inside an embedded SQLite database (`rusqlite` bundled) so the app boots and works reliably in **Airplane Mode**, while enhancing gracefully when online (external marketplace links via `tauri-plugin-opener`, optional reverse-geocoded city label for the clock).

---

## Key Features

### Interactive 3D Desk Diorama (Dashboard)
- **Floating claymation desk** rendered with Three.js / React Three Fiber (`frameloop="demand"`, capped DPR, zero CDN assets).
- **Physical pull-cord lamp switch**: pull down or tap the cord bead beneath the desk lamp to toggle **Light Mode** (lamp off, warm cream) and **Dark Mode** (lamp on, warm spotlight aimed toward the journal).
- **Direct object interaction & zoom**: tap Finance coins, Wishlist gift box, Declutter box, Focus lamp, or Logbook journal to zoom in and open quick actions.
- **Monthly Overview** chart powered by **Recharts** plus a compact **Location Clock & Timer** strip right above the summary cards.

### Finance
- Multi-wallet tracking (cash, bank, e-wallet) with full CRUD and privacy balance toggle.
- Integer-only **IDR (`Rp`)** accounting with safe-to-spend balance calculation (`Total Balance − Saving Goals`).
- Quick **Expense**, **Income**, and **Transfer** logging, custom categories with 2D icons, and **Daily / Weekly / Monthly** budget guard.
- **Cashflow Trend** (`Week` / `Month` / `Year` bar chart) and **Spending by Category** (donut chart) powered by **Recharts**.

### Items (Wishlist & Declutter)
- **Wishlist** with priority badges, cooling-off tracking, multi-store link comparison (opened securely via `tauri-plugin-opener`), and optional local photo attachments.
- **Financial readiness warning**: highlights when the active wishlist estimate exceeds your safe-to-spend balance.
- **Anti-impulsive flow**: mark items as *Purchased* (logs transaction) or *Skip Purchase* (tracks money saved).
- **Declutter** tracker for items to donate, discard, or sell.

### Focus & Study
- **Pomodoro**, **Stopwatch**, and **Log Manually** modes.
- Custom study topics (add, edit, delete) with daily targets and per-topic progress.
- **Last 7 Days** focus chart (Recharts) and optional offline ambient sound via Web Audio API.

### Daily Logbook
- Structured daily reflection (*Activities*, *Lessons Learned*, *Obstacles*) with Mood & Energy ratings (1–5).
- Interactive monthly calendar archive with mood indicators, one-tap copy, clear-all confirmation, and **Mood vs Energy Trend** chart (Recharts).

### Clock & Custom Timer
- Automatically tracks your **device local timezone** 100% offline.
- Optional **`Use Current Location`** button (`navigator.geolocation`) to display your city/area name (with offline coordinate fallback).
- Built-in **custom countdown timer** with reusable presets that continues ticking across tabs.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **App Framework** | Tauri v2 (Android & Desktop) |
| **Backend** | Rust (Edition 2021), `rusqlite` (`bundled`, WAL mode), `serde`, `uuid` (v7), `chrono`, `zip` |
| **Frontend** | React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4 |
| **3D Graphics** | Three.js, `@react-three/fiber`, `@react-three/drei` (100% local assets) |
| **Charts** | Recharts |
| **Icons & Font** | Custom 2D duotone SVGs, `lucide-react`, `@fontsource/plus-jakarta-sans` (bundled) |
| **Testing & CI** | Vitest, `cargo test`, `cargo clippy`, GitHub Actions (automated APK builds) |

---

## Project Structure

```text
lifeos/
├── .github/workflows/android-build.yml   # CI quality gate & automated APK release
├── src/
│   ├── components/
│   │   ├── shared/                       # ScrollReveal, Toast, LoadingScreen3D
│   │   └── ui/                           # Button, Card, BottomSheet, NavIcons
│   ├── features/
│   │   ├── clock/                        # ClockSheet (device clock, GPS, custom timer)
│   │   ├── dashboard/                    # DashboardPage, HeroCanvas3D, DeskDiorama, DeskLampWithCord
│   │   ├── finance/                      # FinancePage, CashflowChart, CategoryBreakdownBar, CategoryIcon
│   │   ├── focus/                        # FocusPage (Pomodoro, Stopwatch, Manual, Topics)
│   │   ├── items/                        # ItemsPage (Wishlist & Declutter)
│   │   ├── logbook/                      # LogbookPage (Journal, Calendar, Mood/Energy Trend)
│   │   └── settings/                     # SettingsSheet (Theme & Local Backup/Restore)
│   ├── lib/                              # Typed Tauri IPC bridge, clock helpers, cn()
│   ├── types/                            # Shared TypeScript DTOs matching Rust structs
│   └── utils/                            # Pure helpers (IDR currency, dates, URL validation)
└── src-tauri/
    ├── migrations/0001_init.sql          # Embedded SQLite schema (UUIDv7, integer IDR)
    └── src/
        ├── db/                           # Connection & startup migrations
        ├── models/                       # Serde camelCase DTOs
        └── commands/                     # Tauri IPC handlers & backup/restore
```

---

## Getting Started

### Prerequisites
- **Node.js** 20+ & **npm**
- **Rust** (stable) for desktop/backend builds (optional for frontend-only preview)

### Frontend Development & Checks
```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server (browser preview with local mock data)
npm run test         # Run Vitest unit tests
npm run build        # Type-check and build production bundle
```

### Rust Backend Checks
```bash
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

### Desktop Tauri Dev
```bash
npm run tauri dev
```

---

## Download Android APK

Prebuilt `aarch64` debug-signed Android APKs are generated automatically via GitHub Actions on every version tag (`v*`):

1. Visit the [**Releases**](https://github.com/coollibrarian/lifeos/releases) page.
2. Download `lifeos-v1.0.5-aarch64.apk`.
3. Install on your Android device (allow installing from your browser/file manager if prompted).

---

## Privacy & Offline-First Architecture

- **No accounts, no cloud lock-in, no tracking.**
- All finances, items, focus sessions, and logbook entries are stored locally in SQLite (`life_os.db`).
- External links open only in your system browser after strict `http://` / `https://` validation.
- Backup and restore your data anytime using local `.zip` / JSON export inside **Settings**.
