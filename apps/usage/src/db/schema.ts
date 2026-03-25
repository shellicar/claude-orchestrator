import Database from "better-sqlite3";

export function createSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      message_id TEXT PRIMARY KEY,
      uuid TEXT UNIQUE NOT NULL,
      session_id TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      timestamp_local TEXT NOT NULL,
      date_local TEXT NOT NULL,
      model TEXT,
      is_error INTEGER NOT NULL DEFAULT 0,
      is_synthetic INTEGER NOT NULL DEFAULT 0,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cache_read_input_tokens INTEGER NOT NULL DEFAULT 0,
      cache_creation_input_tokens INTEGER NOT NULL DEFAULT 0,
      cache_creation_ephemeral_5m INTEGER NOT NULL DEFAULT 0,
      cache_creation_ephemeral_1h INTEGER NOT NULL DEFAULT 0,
      web_search_requests INTEGER NOT NULL DEFAULT 0,
      web_fetch_requests INTEGER NOT NULL DEFAULT 0,
      service_tier TEXT,
      speed TEXT,
      project TEXT NOT NULL,
      git_branch TEXT,
      version TEXT,
      slug TEXT,
      agent_id TEXT,
      is_sidechain INTEGER NOT NULL DEFAULT 0,
      source_file TEXT NOT NULL,
      machine_id TEXT NOT NULL,
      synced_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      project TEXT,
      slug TEXT,
      version TEXT,
      started_at TEXT,
      ended_at TEXT,
      started_at_local TEXT,
      ended_at_local TEXT,
      date_local TEXT,
      duration_seconds INTEGER,
      message_count INTEGER,
      error_count INTEGER,
      total_input INTEGER,
      total_output INTEGER,
      total_cache_read INTEGER,
      total_cache_creation INTEGER,
      models_used TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      file_path TEXT PRIMARY KEY,
      file_mtime REAL NOT NULL,
      file_size INTEGER NOT NULL,
      last_synced TEXT NOT NULL,
      messages_count INTEGER NOT NULL DEFAULT 0
    );
  `);

  createIndexes(db);
  createViews(db);
}

function createIndexes(db: Database.Database): void {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
    CREATE INDEX IF NOT EXISTS idx_messages_date_local ON messages(date_local);
    CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp);
    CREATE INDEX IF NOT EXISTS idx_messages_project ON messages(project);
    CREATE INDEX IF NOT EXISTS idx_messages_model ON messages(model);
    CREATE INDEX IF NOT EXISTS idx_sessions_date_local ON sessions(date_local);
    CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project);
    CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at);
  `);
}

function createViews(db: Database.Database): void {
  db.exec(`
    DROP VIEW IF EXISTS daily_summary;
    CREATE VIEW daily_summary AS
    SELECT
      date_local,
      COUNT(*) as messages,
      SUM(CASE WHEN is_error = 1 THEN 1 ELSE 0 END) as errors,
      SUM(input_tokens) as input_tokens,
      SUM(output_tokens) as output_tokens,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation,
      SUM(cache_creation_ephemeral_5m) as ephemeral_5m,
      SUM(cache_creation_ephemeral_1h) as ephemeral_1h,
      SUM(web_search_requests) as web_searches,
      SUM(web_fetch_requests) as web_fetches
    FROM messages
    GROUP BY date_local
    ORDER BY date_local DESC;

    DROP VIEW IF EXISTS weekly_summary;
    CREATE VIEW weekly_summary AS
    SELECT
      SUBSTR(date_local, 1, 4) || '-W' || PRINTF('%02d',
        CAST(STRFTIME('%W', date_local) AS INTEGER) + 1
      ) as week,
      COUNT(*) as messages,
      SUM(CASE WHEN is_error = 1 THEN 1 ELSE 0 END) as errors,
      SUM(input_tokens) as input_tokens,
      SUM(output_tokens) as output_tokens,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation
    FROM messages
    GROUP BY week
    ORDER BY week DESC;

    DROP VIEW IF EXISTS monthly_summary;
    CREATE VIEW monthly_summary AS
    SELECT
      SUBSTR(date_local, 1, 7) as month,
      COUNT(*) as messages,
      SUM(CASE WHEN is_error = 1 THEN 1 ELSE 0 END) as errors,
      SUM(input_tokens) as input_tokens,
      SUM(output_tokens) as output_tokens,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation
    FROM messages
    GROUP BY month
    ORDER BY month DESC;

    DROP VIEW IF EXISTS project_summary;
    CREATE VIEW project_summary AS
    SELECT
      project,
      COUNT(*) as messages,
      COUNT(DISTINCT session_id) as sessions,
      MIN(date_local) as first_date,
      MAX(date_local) as last_date,
      SUM(input_tokens) as input_tokens,
      SUM(output_tokens) as output_tokens,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation
    FROM messages
    GROUP BY project
    ORDER BY last_date DESC;

    DROP VIEW IF EXISTS model_summary;
    CREATE VIEW model_summary AS
    SELECT
      model,
      date_local,
      COUNT(*) as messages,
      SUM(input_tokens) as input_tokens,
      SUM(output_tokens) as output_tokens,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation
    FROM messages
    WHERE is_synthetic = 0
    GROUP BY model, date_local
    ORDER BY date_local DESC, model;
  `);
}
