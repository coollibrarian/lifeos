# AGENTS.md — LifeOS

> Written in English for maximum precision with AI coding agents (Antigravity, Cursor, Windsurf, Copilot, Claude Code). Keep this file at the repository root as the permanent system rulebook.

---

## 1. Project Overview

- **Name**: LifeOS
- **Description**: An offline-first personal life management application that works seamlessly **both offline and online**, built with Tauri v2, Rust, React, and an interactive 3D claymation desk diorama dashboard.
- **Goal**: Unify daily personal finance tracking, conscious spending & decluttering (Wishlist with direct store links + Declutter tracker), deep-work/study focus tracking, and daily structured logbook reflections in a single fast, private app that remains fully usable offline and supports online access when connected (external marketplace links, optional cloud sync/remote backup).
- **Target Users**: Single personal user (primary target: Android smartphone; secondary target: Desktop via Tauri v2 cross-platform build).
- **Version**: `v1.0.0-dev` (Current milestone: MVP `v0.1.0`)
- **Status**: Active development

---

## 2. Tech Stack

- **Backend Language**: Rust (Edition 2021, strict Clippy compliance)
- **Frontend Language**: TypeScript (`strict: true`)
- **App Framework**: Tauri v2 (Android Mobile + Desktop)
- **Frontend Framework**: React 19 + Vite
- **3D Graphics**: Three.js + `@react-three/fiber` + `@react-three/drei` (100% local assets, zero CDN fetches)
- **Styling**: Tailwind CSS + `clsx` / `tailwind-merge` (`cn()`)
- **UI Icons & Fonts**: `lucide-react` + `@fontsource/plus-jakarta-sans` (bundled locally)
- **Database**: Embedded SQLite via `rusqlite` (`features = ["bundled"]`, WAL mode, `PRAGMA foreign_keys = ON`)
- **External Link Handling**: `tauri-plugin-opener` (restricted to `http://**` and `https://**`)
- **State Management**: React local state (`useState`/`useReducer`) + lightweight global store (Zustand) only when shared across distant modules
- **Data Fetching / IPC**: Typed Tauri `invoke()` wrappers in `src/lib/tauri.ts` for local SQLite persistence; optional online sync/fetch helpers are gated cleanly behind explicit user action and network availability so core flows always work offline.
- **Package Manager**: `npm` (frontend) + `cargo` (Rust backend). **Never mix yarn/pnpm/bun with npm.**
- **Build & Deployment**: Local web preview (`npm run dev`) + Automated Cloud Android APK build via GitHub Actions (`.github/workflows/android-build.yml`)

---

## 3. Commands

```bash
# Frontend Development (Fast UI & 3D preview on lightweight hardware)
npm run dev                 # Start Vite dev server
npm run build               # Type-check and build production web bundle
npm run lint                # Run ESLint
npm run format              # Run Prettier
npm run test                # Run Vitest unit tests

# Package Management
npm install <package>       # Always use npm (never yarn, pnpm, or bun)

# Rust & Tauri Backend
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
cargo fmt --manifest-path src-tauri/Cargo.toml

# Tauri App Commands
npm run tauri dev           # Run desktop Tauri app locally
npm run tauri android init  # Initialize src-tauri/gen/android (run once)
npm run tauri android dev   # Run on connected Android device (heavy; prefer CI for APK)
npm run tauri android build # Build release APK (automated in GitHub Actions)
```

> **Hardware Constraint Note**: Avoid heavy local Android NDK/Gradle compilation on low-spec laptops. Develop and test UI/3D in Vite (`npm run dev`) and Rust logic via `cargo test`, then trigger GitHub Actions to compile signed/debug Android APKs.

---

## 4. Project Structure

Architecture: **Feature-Based Modular Architecture (Frontend)** + **Layered Clean Modules (Rust Backend)**

```text
life-os/
├── AGENTS.md                        # Permanent AI agent rules (this file)
├── .agents/                         # Project specs (PRD, ARCHITECTURE, DESIGN, etc.)
├── .github/
│   └── workflows/
│       └── android-build.yml        # Automated cloud APK build pipeline
├── public/
│   └── draco/                       # Local Draco WASM decoder (offline 3D, no CDN)
├── src/                             # Frontend (React + TypeScript + R3F + Tailwind)
│   ├── main.tsx                     # App entry point + local font imports
│   ├── App.tsx                      # Root shell & mobile bottom navigation
│   ├── components/
│   │   ├── ui/                      # Base primitives (Button, Card, BottomSheet, Input)
│   │   └── shared/                  # Cross-module components (FAB, Toast, EmptyState)
│   ├── features/
│   │   ├── dashboard/               # HeroCanvas3D, DeskDiorama, SummaryOverlay
│   │   ├── finance/                 # Wallets, Quick Transaction, Sinking Funds
│   │   ├── items/                   # Wishlist (with store links) & Declutter tabs
│   │   ├── focus/                   # Pomodoro/Stopwatch timer & study topic stats
│   │   ├── logbook/                 # Daily journal editor & calendar archive
│   │   └── settings/                # Local backup/restore (.zip/JSON), auto-backup info
│   ├── lib/
│   │   ├── tauri.ts                 # Strongly-typed invoke() bridge & opener wrapper
│   │   └── cn.ts                    # Tailwind class merge helper
│   ├── types/                       # Shared TypeScript interfaces matching Rust structs
│   ├── utils/                       # Pure helpers (IDR currency, dates, duration)
│   └── assets/
│       ├── models/                  # Blender .glb diorama assets (< 1 MB)
│       └── textures/                # Local Matcap & baked AO .webp textures
└── src-tauri/                       # Rust Backend & Mobile Target
    ├── Cargo.toml                   # Rust crates (tauri, rusqlite bundled, serde, uuid, chrono, zip)
    ├── tauri.conf.json              # App metadata & bundle identifier
    ├── capabilities/
    │   └── default.json             # Strict Tauri v2 capability permissions
    ├── migrations/
    │   └── 0001_init.sql            # Embedded SQLite schema & indexes
    └── src/
        ├── main.rs                  # Desktop binary wrapper -> calls app_lib::run()
        ├── lib.rs                   # Primary entry point (#[cfg_attr(mobile, tauri::mobile_entry_point)])
        ├── error.rs                 # Unified AppError (thiserror + serde::Serialize)
        ├── db/
        │   ├── mod.rs               # SQLite connection, WAL PRAGMA, app_data_dir()
        │   └── migrate.rs           # Automatic schema migration runner on startup
        ├── models/                  # Serde DTOs (finance, items, focus, logbook, dashboard)
        └── commands/                # #[tauri::command] IPC handlers + backup/restore
```

File Placement Rules:
- Base UI primitives always live in `src/components/ui/`.
- Shared cross-module TypeScript types live in `src/types/`; feature-only types live in `src/features/<feature>/types.ts`.
- All Tauri `invoke()` calls MUST go through `src/lib/tauri.ts` (never scatter raw `invoke()` calls inside UI components).
- All Rust mobile setup MUST be registered in `src-tauri/src/lib.rs`, never exclusively in `main.rs`.
- NEVER create new top-level root directories without explicit user confirmation.

---

## 5. Naming Conventions

```text
# Files & Folders
- React Components  : PascalCase.tsx (e.g., HeroCanvas3D.tsx, DeskDiorama.tsx, BottomSheet.tsx)
- Non-components TS : camelCase.ts or kebab-case.ts (e.g., format.ts, tauri.ts, useFocusTimer.ts)
- Feature Folders   : kebab-case (e.g., src/features/items/, src/features/logbook/)
- Rust Modules/Files: snake_case.rs (e.g., daily_logbook.rs, item_links.rs)
- SQLite Tables/Cols: snake_case (e.g., personal_items, daily_target_minutes)

# Inside Code (TypeScript)
- Variables / Funcs : camelCase (e.g., remainingBudgetIdr, handleOpenStore)
- Constants         : UPPER_SNAKE_CASE (e.g., CLAY_PROPS, MOOD_PALETTES, MAX_DPR)
- Types / Interfaces: PascalCase (e.g., DashboardHeroState, PersonalItem)

# Inside Code (Rust)
- Structs / Enums   : PascalCase with #[serde(rename_all = "camelCase")] for IPC DTOs
- Functions / Vars  : snake_case (e.g., get_dashboard_hero_state, create_transaction)

# Git Branches
- New feature       : feat/<feature-name>
- Bug fix           : fix/<bug-name>
- Refactor / Docs   : refactor/<scope>, docs/<scope>
```

---

## 6. Code Conventions

```text
# General Principles
- Enforce Clean Code, DRY, and strict **Offline-First + Online-Ready** design (core features must work offline; online features degrade gracefully when disconnected).
- Extract any UI block or utility logic reused more than once.
- Write all code identifiers, Rust docs, technical comments, and user-facing UI labels in **English (US / en-US)** while preserving integer IDR (`Rp`) currency formatting unless configured otherwise.
- All monetary values MUST be stored and calculated as whole integers (IDR, i64 in Rust / number in TS). Never use floating-point math for Rupiah amounts.
- All primary keys MUST be UUIDv7 strings (time-sortable, future cloud-sync ready).
- All timestamps MUST be ISO-8601 strings; dates use YYYY-MM-DD.

# TypeScript Rules
- strict: true is mandatory.
- NEVER use `any`. Use `unknown` with explicit narrowing or proper interfaces.
- Always declare explicit return types for exported functions and IPC wrappers.

# Rust Rules
- Avoid `.unwrap()` and `.expect()` in production command paths; propagate typed `Result<T, AppError>` using `?`.
- Always use parameterized SQL queries (`params![...]`); NEVER interpolate user strings into SQL.
- Wrap multi-table mutations (e.g., completing a wishlist item + recording a finance transaction) inside an explicit SQLite transaction (`conn.transaction()`).

# Import Order (TypeScript)
1. External libraries (react, three, @react-three/fiber, lucide-react)
2. Internal absolute/lib imports (@/lib/tauri, @/components/ui/...)
3. Relative feature imports (./DeskDiorama, ./types)
4. Type-only imports (`import type { ... }`)
5. Local assets and styles

# Error Handling
- Frontend: Wrap every async IPC call in `try-catch` and surface human-readable Indonesian toast messages.
- Backend: Map all `rusqlite::Error`, `std::io::Error`, and validation failures into `AppError` (serialized cleanly for IPC).
```

---

## 7. Component Rules

```text
# Component Structure Order
1. Imports
2. Types / Props Interface
3. Constants (if component-scoped)
4. Component Definition
5. Hooks (useState, useRef, useMemo, useEffect, useThree/useFrame)
6. Event Handlers
7. JSX Return
8. Named Export (prefer named exports over default exports for maintainability)

# Props & 3D Component Rules
- Always type props explicitly and provide sensible defaults for optional props.
- 3D interactive meshes MUST implement the tap-vs-drag guard (`if (e.delta > 6) return;`) to prevent accidental taps while orbiting on touchscreens.
- Every 3D canvas MUST provide a graceful 2D fallback if `webglcontextlost` occurs.
```

---

## 8. Styling Rules

```text
# Core Styling
- Use Tailwind CSS utility classes directly in JSX.
- Use `cn()` (`clsx` + `tailwind-merge`) for conditional class composition.
- NEVER use `!important`.
- Avoid inline `style={}` except for truly dynamic runtime values (e.g., progress bar width percentage).
- Class order: layout > spacing > sizing > color > typography > state.

# Mobile-First & Theme Rules
- Design mobile-first (360px–430px primary viewport) with safe touch targets (min 44x44px).
- Follow the Warm Cream + Forest Green + Soft Clay palette defined in `.agents/DESIGN.md`.
- Use CSS custom properties (variables) for theme tokens; avoid scattering arbitrary raw hex colors across components.
- Use `tabular-nums` for currency balances, budgets, and focus timers.
```

---

## 9. IPC & Data Layer Rules (Local-First)

```text
# Communication Pattern
- Core persistence goes through Tauri IPC commands (`#[tauri::command]`) backed by local SQLite (`life_os.db`).
- Optional online access (e.g., opening store links, future cloud sync, or web-compatible API endpoints) MUST NOT block offline boot or core CRUD flows.
- Frontend reads/writes strictly via typed wrapper functions in `src/lib/tauri.ts`.

# Standard IPC Response Contract
- Success: returns strongly-typed `T` (serialized camelCase JSON from Rust).
- Failure: returns serialized `AppError` `{ code: string, message: string }`.
- Never leak raw SQL strings or internal filesystem paths in user-facing error messages.

# Local Media & External URLs
- Store item photos as compressed `.webp` files under `<app_data_dir>/media/items/`, store only relative paths in SQLite, and load via `convertFileSrc()`. NEVER store images as SQLite BLOBs.
- Open wishlist store links ONLY through `tauri-plugin-opener` after validating `/^https?:\/\//i`. Never load external URLs inside the Tauri WebView.
```

---

## 10. State Management Rules

```text
# State Hierarchy
1. SQLite (Source of Truth): All persisted user data lives in `life_os.db`.
2. Local Component State (`useState`): Form inputs, active modal/bottom sheet, transient UI toggles.
3. Lifted State / Lightweight Store (Zustand): Active `DashboardHeroState`, active focus timer tick, and cross-tab refresh signals.

# Rules
- After any mutation (e.g., new transaction, completed declutter item, logged focus session), trigger a targeted refresh of `get_dashboard_hero_state` so the 3D diorama updates immediately.
- Never mirror the entire SQLite database in React Context; keep React state lean and query-scoped.
```

---

## 11. Performance Rules

```text
# 3D Mobile WebView Optimization (Mandatory)
- ALWAYS use `frameloop="demand"` on `<Canvas>`. Call `invalidate()` only when state changes, transitions animate, or the user interacts. GPU usage must drop to 0% when idle.
- Cap device pixel ratio to `dpr={[1, 1.75]}`.
- NEVER enable expensive real-time shadow maps on mobile; use lightweight blob shadows or Blender-baked Ambient Occlusion textures (`512x512`–`1024x1024` `.webp`).
- Keep total `.glb` diorama assets under 1 MB and 15,000–25,000 triangles.
- Pause/unmount or skip 3D updates when navigating away from the Dashboard tab.

# Offline & Bundle Discipline
- NEVER use `<Environment preset="..." />` from `@react-three/drei` (it fetches remote HDRI files from CDN).
- Always point DracoLoader to local `/draco/` if Draco compression is used.
- Use SQLite indexes on all date and foreign-key filter columns (`transacted_at`, `session_date`, `flow_type`, `status`, `log_date`).
```

---

## 12. Git Rules

> After completing each logical unit of work, commit cleanly to Git so every step is auditable and reversible.

```text
# Conventional Commit Format
feat     : add new feature or module capability
fix      : fix a bug in Rust, SQLite, UI, or 3D scene
refactor : restructure code without changing behavior
perf     : improve 3D rendering, SQLite query, or bundle performance
style    : UI styling or code formatting adjustments
docs     : update AGENTS.md or .agents/ documentation
ci       : update GitHub Actions APK build workflow

# Mandatory Rules
- NEVER commit `.env`, Android signing keystores (`.jks`/`.keystore`), or personal `.db` backup files.
- Keep commits atomic (one feature or fix per commit).
```

---

## 13. Features Roadmap

```text
# Completed (Design & Prototype)
- [x] Finalized 4-module offline architecture (Finance, Wishlist/Declutter, Focus, Logbook)
- [x] Designed SQLite schema (`0001_init.sql`) with UUIDv7 & integer IDR
- [x] Built interactive 3D Claymation Desk Diorama prototype (React Three Fiber / Three.js)

# In-Progress (MVP v0.1 — Core Foundation)
- [ ] Tauri v2 + Rust project initialization & `rusqlite` bundled setup
- [ ] Dashboard "Hari Ini" with 3D Hero Diorama + 2D Summary Overlay
- [ ] Module 1: Finance (Wallets, Quick Income/Expense/Transfer, Sinking Funds)
- [ ] Module 2: Personal Items (Wishlist + Store Links via opener, Declutter, Finance link)
- [ ] Offline Backup/Restore (Daily `VACUUM INTO` auto-backup + 1-tap `.zip`/JSON export)
- [ ] GitHub Actions Android APK cloud build workflow

# Planned (v0.2 & v0.3)
- [ ] Module 3: Focus & Study Tracker (Pomodoro/Stopwatch, daily target progress)
- [ ] Module 4: Daily Logbook & Mood/Energy Reflection
- [ ] Phase 2 Extras: Minimalist Habit Tracker (heatmap) & Quick Capture Inbox
- [ ] Phase 3 Polish: PIN/Biometric lock, local reminder notifications, Blender `.glb` swap
```

---

## 14. Testing

```text
# Approach
- Rust Backend: `cargo test` using in-memory SQLite (`Connection::open_in_memory()`) for all schema migrations, CRUD operations, financial balance math, and wishlist-to-transaction atomic writes.
- Frontend Logic: Vitest for currency/date utilities, cooling-off day calculations, URL validation, and dashboard ratio clamping.
- Manual Device QA: Verify zero-network airplane-mode boot, touch orbit/tap accuracy, and marketplace link opening on physical Android hardware.
```

---

## 15. Do Not

> IF USER INSTRUCTIONS ARE AMBIGUOUS, STOP AND ASK FIRST. NEVER ASSUME.

```text
# Offline & Assets
- NEVER introduce hard runtime CDN dependencies for core app boot (Google Fonts CDN, Drei Environment presets, remote Draco WASM, external icon URLs). The app MUST boot and function in Airplane Mode, and enhance seamlessly when online.
- NEVER store user photos/covers as BLOBs inside SQLite.

# Files & Schema
- NEVER create root folders, delete/move files, or alter `0001_init.sql` schema without explicit confirmation.
- NEVER install new npm packages or Rust crates without user approval.

# Code & Safety
- NEVER use TypeScript `any` or floating-point numbers (`f32`/`f64`) for Rupiah currency storage.
- NEVER use raw string interpolation in SQL queries.
- NEVER open unvalidated URL schemes (`javascript:`, `file:`, `intent:`) through `tauri-plugin-opener`.
- NEVER use `frameloop="always"` on the mobile 3D `<Canvas>`.
```

---

## 16. Environment Variables

LifeOS works **offline-first** with no mandatory runtime secrets. Optional build-time, CI, or future online-sync variables:

```bash
# Local Development (Optional — Vite)
VITE_APP_NAME="LifeOS"
VITE_APP_VERSION="1.0.0-dev"

# GitHub Actions Secrets (Android Release Signing Only — Never commit!)
ANDROID_KEYSTORE_BASE64=""
ANDROID_KEYSTORE_PASSWORD=""
ANDROID_KEY_ALIAS=""
ANDROID_KEY_PASSWORD=""
```
