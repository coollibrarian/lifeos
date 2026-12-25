-- LifeOS Initial SQLite Schema (0001_init.sql)
-- Monetary values: whole integer IDR (INTEGER, never REAL/float).
-- Primary keys: UUIDv7 TEXT strings.
-- Timestamps: ISO-8601 TEXT; dates: YYYY-MM-DD TEXT.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- Module 1: Finance (Cashflow & Sinking Funds)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallets (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('cash', 'bank', 'ewallet', 'investment')),
    initial_balance INTEGER NOT NULL DEFAULT 0,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS finance_categories (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    icon TEXT NOT NULL DEFAULT 'tag',
    color TEXT NOT NULL DEFAULT '#2f5d50',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY NOT NULL,
    wallet_id TEXT NOT NULL,
    to_wallet_id TEXT,
    category_id TEXT,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    note TEXT,
    transacted_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (wallet_id) REFERENCES wallets(id),
    FOREIGN KEY (to_wallet_id) REFERENCES wallets(id),
    FOREIGN KEY (category_id) REFERENCES finance_categories(id),
    CHECK (
        (type = 'transfer' AND to_wallet_id IS NOT NULL AND to_wallet_id <> wallet_id)
        OR (type IN ('income', 'expense') AND to_wallet_id IS NULL)
    )
);

CREATE TABLE IF NOT EXISTS saving_goals (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    target_amount INTEGER NOT NULL CHECK (target_amount > 0),
    current_amount INTEGER NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
    wallet_id TEXT,
    deadline_date TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (wallet_id) REFERENCES wallets(id)
);

-- ---------------------------------------------------------------------------
-- Module 2: Personal Items (Wishlist & Declutter)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS personal_items (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    flow_type TEXT NOT NULL CHECK (flow_type IN ('wishlist', 'declutter')),
    action_type TEXT NOT NULL CHECK (action_type IN ('buy', 'discard', 'donate', 'sell')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    estimated_price INTEGER CHECK (estimated_price IS NULL OR estimated_price >= 0),
    final_price INTEGER CHECK (final_price IS NULL OR final_price >= 0),
    target_note TEXT,
    photo_path TEXT,
    saving_goal_id TEXT,
    transaction_id TEXT,
    cooling_off_until TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT,
    FOREIGN KEY (saving_goal_id) REFERENCES saving_goals(id) ON DELETE SET NULL,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS item_links (
    id TEXT PRIMARY KEY NOT NULL,
    item_id TEXT NOT NULL,
    store_name TEXT NOT NULL,
    url TEXT NOT NULL,
    price_idr INTEGER CHECK (price_idr IS NULL OR price_idr >= 0),
    is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
    created_at TEXT NOT NULL,
    FOREIGN KEY (item_id) REFERENCES personal_items(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Module 3: Focus & Study Tracker
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS focus_topics (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    daily_target_minutes INTEGER NOT NULL DEFAULT 60 CHECK (daily_target_minutes > 0),
    color TEXT NOT NULL DEFAULT '#2f5d50',
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS focus_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    topic_id TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('pomodoro', 'stopwatch', 'manual')),
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    started_at TEXT NOT NULL,
    ended_at TEXT NOT NULL,
    session_date TEXT NOT NULL,
    focus_note TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (topic_id) REFERENCES focus_topics(id)
);

-- ---------------------------------------------------------------------------
-- Module 4: Daily Logbook & Reflection
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS daily_logbooks (
    id TEXT PRIMARY KEY NOT NULL,
    log_date TEXT NOT NULL UNIQUE,
    activities TEXT NOT NULL DEFAULT '',
    lessons_learned TEXT NOT NULL DEFAULT '',
    obstacles TEXT NOT NULL DEFAULT '',
    mood_score INTEGER NOT NULL DEFAULT 3 CHECK (mood_score BETWEEN 1 AND 5),
    energy_score INTEGER NOT NULL DEFAULT 3 CHECK (energy_score BETWEEN 1 AND 5),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Required Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transacted_at);
CREATE INDEX IF NOT EXISTS idx_transactions_wallet ON transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_items_flow_status ON personal_items(flow_type, status);
CREATE INDEX IF NOT EXISTS idx_item_links_item ON item_links(item_id);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_date ON focus_sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_topic ON focus_sessions(topic_id);
CREATE INDEX IF NOT EXISTS idx_daily_logbooks_date ON daily_logbooks(log_date);
