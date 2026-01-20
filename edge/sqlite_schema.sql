-- SQLite Schema for Equine Oracle Edge Deployment
-- Lightweight database for offline operation in racing venues and betting shops
-- 
-- Features:
-- - Minimal schema for core functionality
-- - Efficient indexing for fast queries
-- - Sync metadata for cloud synchronization
-- - Offline prediction storage

-- Enable foreign keys
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;  -- Write-Ahead Logging for better concurrency
PRAGMA synchronous = NORMAL;  -- Balance between safety and performance

-- ============================================================================
-- Core Tables
-- ============================================================================

-- Races: Race metadata and results
CREATE TABLE IF NOT EXISTS races (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    race_id TEXT UNIQUE NOT NULL,
    race_name TEXT NOT NULL,
    track_name TEXT NOT NULL,
    race_date DATETIME NOT NULL,
    race_time TEXT,
    distance_meters INTEGER,
    going TEXT,  -- Track condition (firm, good, soft, heavy)
    weather_conditions TEXT,
    temperature_celsius REAL,
    wind_speed_kmh REAL,
    precipitation_mm REAL,
    
    -- Results (populated after race completes)
    winner_name TEXT,
    second_name TEXT,
    third_name TEXT,
    fourth_name TEXT,
    winning_time TEXT,
    
    -- Metadata
    status TEXT DEFAULT 'upcoming',  -- upcoming, running, completed, cancelled
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    synced_at DATETIME,
    
    UNIQUE(race_id)
);

CREATE INDEX idx_races_date ON races(race_date);
CREATE INDEX idx_races_track ON races(track_name);
CREATE INDEX idx_races_status ON races(status);
CREATE INDEX idx_races_synced ON races(synced_at);

-- Horses: Horse profiles and form
CREATE TABLE IF NOT EXISTS horses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    horse_id TEXT UNIQUE NOT NULL,
    horse_name TEXT NOT NULL,
    age INTEGER,
    gender TEXT,  -- M, F, G
    color TEXT,
    sire TEXT,
    dam TEXT,
    
    -- Form statistics (cached)
    races_run INTEGER DEFAULT 0,
    wins INTEGER DEFAULT 0,
    places INTEGER DEFAULT 0,
    win_rate REAL DEFAULT 0.0,
    avg_speed_rating REAL DEFAULT 0.0,
    
    -- Metadata
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    synced_at DATETIME,
    
    UNIQUE(horse_id)
);

CREATE INDEX idx_horses_name ON horses(horse_name);
CREATE INDEX idx_horses_synced ON horses(synced_at);

-- Race Entries: Horses entered in races
CREATE TABLE IF NOT EXISTS race_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    race_id TEXT NOT NULL,
    horse_id TEXT NOT NULL,
    barrier_position INTEGER,
    weight_kg REAL,
    jockey_name TEXT,
    trainer_name TEXT,
    form_string TEXT,  -- e.g., "321F4"
    odds_decimal REAL,
    
    -- Prediction fields (populated by model)
    predicted_position INTEGER,
    predicted_confidence REAL,
    
    -- Results
    finishing_position INTEGER,
    result_status TEXT,  -- win, place, unplaced, scratched
    
    -- Metadata
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    synced_at DATETIME,
    
    FOREIGN KEY (race_id) REFERENCES races(race_id),
    FOREIGN KEY (horse_id) REFERENCES horses(horse_id),
    UNIQUE(race_id, horse_id)
);

CREATE INDEX idx_entries_race ON race_entries(race_id);
CREATE INDEX idx_entries_horse ON race_entries(horse_id);
CREATE INDEX idx_entries_synced ON race_entries(synced_at);

-- ============================================================================
-- Predictions Table
-- ============================================================================

-- Predictions: Generated predictions for races
CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    prediction_id TEXT UNIQUE NOT NULL,
    race_id TEXT NOT NULL,
    
    -- Prediction data (JSON)
    model_name TEXT,
    predictions_json TEXT,  -- JSON array of predictions
    confidence_scores_json TEXT,  -- JSON array of confidence scores
    inference_time_ms REAL,
    
    -- Ranking
    rank_1_horse TEXT,
    rank_2_horse TEXT,
    rank_3_horse TEXT,
    rank_4_horse TEXT,
    
    -- Metadata
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    synced_at DATETIME,
    
    FOREIGN KEY (race_id) REFERENCES races(race_id),
    UNIQUE(prediction_id)
);

CREATE INDEX idx_predictions_race ON predictions(race_id);
CREATE INDEX idx_predictions_created ON predictions(created_at);
CREATE INDEX idx_predictions_synced ON predictions(synced_at);

-- ============================================================================
-- Accuracy Tracking
-- ============================================================================

-- Accuracy Metrics: Track prediction accuracy
CREATE TABLE IF NOT EXISTS accuracy_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    race_id TEXT NOT NULL,
    prediction_id TEXT,
    
    -- Metrics
    ndcg_at_4 REAL,
    top_4_accuracy REAL,
    correct_positions INTEGER,
    total_predictions INTEGER,
    calibration_score REAL,
    
    -- Metadata
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    synced_at DATETIME,
    
    FOREIGN KEY (race_id) REFERENCES races(race_id),
    FOREIGN KEY (prediction_id) REFERENCES predictions(prediction_id)
);

CREATE INDEX idx_metrics_race ON accuracy_metrics(race_id);
CREATE INDEX idx_metrics_created ON accuracy_metrics(created_at);

-- ============================================================================
-- Sync and Offline Support
-- ============================================================================

-- Sync Log: Track synchronization with cloud
CREATE TABLE IF NOT EXISTS sync_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT UNIQUE NOT NULL,
    entity_type TEXT,  -- races, horses, predictions, metrics
    entity_id TEXT,
    operation TEXT,  -- create, update, delete
    
    -- Sync status
    status TEXT DEFAULT 'pending',  -- pending, synced, failed
    error_message TEXT,
    
    -- Timestamps
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    synced_at DATETIME,
    
    UNIQUE(entity_type, entity_id, operation, created_at)
);

CREATE INDEX idx_sync_status ON sync_log(status);
CREATE INDEX idx_sync_created ON sync_log(created_at);
CREATE INDEX idx_sync_entity ON sync_log(entity_type, entity_id);

-- Sync State: Track overall sync state
CREATE TABLE IF NOT EXISTS sync_state (
    id INTEGER PRIMARY KEY,
    last_sync_at DATETIME,
    last_successful_sync_at DATETIME,
    pending_changes INTEGER DEFAULT 0,
    failed_syncs INTEGER DEFAULT 0,
    
    -- Offline metrics
    offline_duration_minutes INTEGER DEFAULT 0,
    last_online_at DATETIME,
    
    UNIQUE(id)
);

-- Cache: Store API responses for offline use
CREATE TABLE IF NOT EXISTS cache (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cache_key TEXT UNIQUE NOT NULL,
    cache_value TEXT NOT NULL,  -- JSON
    
    -- Metadata
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    ttl_seconds INTEGER,
    
    UNIQUE(cache_key)
);

CREATE INDEX idx_cache_expires ON cache(expires_at);

-- ============================================================================
-- Configuration and Settings
-- ============================================================================

-- Settings: Store configuration
CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT,
    value_type TEXT,  -- string, integer, boolean, json
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(key)
);

-- License: Store license information
CREATE TABLE IF NOT EXISTS license (
    id INTEGER PRIMARY KEY,
    license_key TEXT UNIQUE NOT NULL,
    hardware_fingerprint TEXT,
    
    -- License details
    venue_name TEXT,
    venue_location TEXT,
    license_type TEXT,  -- trial, basic, premium, enterprise
    
    -- Validity
    issued_at DATETIME,
    expires_at DATETIME,
    grace_period_days INTEGER DEFAULT 30,
    
    -- Status
    is_active BOOLEAN DEFAULT 1,
    activation_count INTEGER DEFAULT 0,
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(id)
);

-- ============================================================================
-- Triggers for Automatic Timestamps
-- ============================================================================

CREATE TRIGGER IF NOT EXISTS races_update_timestamp
AFTER UPDATE ON races
BEGIN
    UPDATE races SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS horses_update_timestamp
AFTER UPDATE ON horses
BEGIN
    UPDATE horses SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS entries_update_timestamp
AFTER UPDATE ON race_entries
BEGIN
    UPDATE race_entries SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS predictions_update_timestamp
AFTER UPDATE ON predictions
BEGIN
    UPDATE predictions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS settings_update_timestamp
AFTER UPDATE ON settings
BEGIN
    UPDATE settings SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

-- ============================================================================
-- Views for Common Queries
-- ============================================================================

-- View: Upcoming races with entry counts
CREATE VIEW IF NOT EXISTS upcoming_races_view AS
SELECT 
    r.race_id,
    r.race_name,
    r.track_name,
    r.race_date,
    r.race_time,
    COUNT(re.id) as entry_count,
    r.status
FROM races r
LEFT JOIN race_entries re ON r.race_id = re.race_id
WHERE r.status IN ('upcoming', 'running')
GROUP BY r.race_id
ORDER BY r.race_date ASC;

-- View: Recent predictions with accuracy
CREATE VIEW IF NOT EXISTS recent_predictions_view AS
SELECT 
    p.prediction_id,
    p.race_id,
    r.race_name,
    r.track_name,
    r.race_date,
    p.model_name,
    am.ndcg_at_4,
    am.top_4_accuracy,
    p.created_at
FROM predictions p
JOIN races r ON p.race_id = r.race_id
LEFT JOIN accuracy_metrics am ON p.prediction_id = am.prediction_id
ORDER BY p.created_at DESC
LIMIT 100;

-- View: Sync status summary
CREATE VIEW IF NOT EXISTS sync_status_view AS
SELECT 
    entity_type,
    status,
    COUNT(*) as count,
    MAX(created_at) as last_change
FROM sync_log
GROUP BY entity_type, status
ORDER BY entity_type, status;

-- ============================================================================
-- Initialization Data
-- ============================================================================

-- Initialize sync state
INSERT OR IGNORE INTO sync_state (id, last_sync_at, last_successful_sync_at, pending_changes)
VALUES (1, NULL, NULL, 0);

-- Initialize default settings
INSERT OR IGNORE INTO settings (key, value, value_type) VALUES
    ('app_version', '1.0.0', 'string'),
    ('database_version', '1.0.0', 'string'),
    ('offline_mode', 'false', 'boolean'),
    ('sync_interval_minutes', '30', 'integer'),
    ('cache_ttl_hours', '24', 'integer'),
    ('max_offline_days', '7', 'integer');

-- ============================================================================
-- Indexes for Performance
-- ============================================================================

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_entries_race_horse ON race_entries(race_id, horse_id);
CREATE INDEX IF NOT EXISTS idx_predictions_race_model ON predictions(race_id, model_name);
CREATE INDEX IF NOT EXISTS idx_metrics_race_prediction ON accuracy_metrics(race_id, prediction_id);

-- Full-text search indexes (if needed)
-- CREATE VIRTUAL TABLE IF NOT EXISTS horses_fts USING fts5(horse_name);
