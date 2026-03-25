import type Database from "better-sqlite3";

export function queryRaw(db: Database.Database, sql: string): unknown[] {
  const stmt = db.prepare(sql);
  if (stmt.reader) {
    return stmt.all();
  }
  const result = stmt.run();
  return [{ changes: result.changes, lastInsertRowid: result.lastInsertRowid }];
}

export function queryModels(db: Database.Database): Record<string, unknown>[] {
  return db.prepare(`
    SELECT
      model,
      COUNT(*) as messages,
      COUNT(DISTINCT date_local) as active_days,
      MIN(date_local) as first_date,
      MAX(date_local) as last_date,
      SUM(input_tokens) as input_tokens,
      SUM(output_tokens) as output_tokens,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation
    FROM messages
    WHERE is_synthetic = 0
    GROUP BY model
    ORDER BY messages DESC
  `).all() as Record<string, unknown>[];
}

export function queryStatus(db: Database.Database): Record<string, unknown> {
  const messageCount = (db.prepare("SELECT COUNT(*) as count FROM messages").get() as { count: number }).count;
  const sessionCount = (db.prepare("SELECT COUNT(*) as count FROM sessions").get() as { count: number }).count;
  const fileCount = (db.prepare("SELECT COUNT(*) as count FROM sync_state").get() as { count: number }).count;
  const lastSync = db.prepare("SELECT MAX(last_synced) as last FROM sync_state").get() as { last: string | null };
  const dateRange = db.prepare("SELECT MIN(date_local) as first, MAX(date_local) as last FROM messages").get() as { first: string | null; last: string | null };
  const totalTokens = db.prepare(`
    SELECT
      SUM(input_tokens) as input,
      SUM(output_tokens) as output,
      SUM(cache_read_input_tokens) as cache_read,
      SUM(cache_creation_input_tokens) as cache_creation
    FROM messages
  `).get() as Record<string, number>;

  return {
    messages: messageCount,
    sessions: sessionCount,
    files_tracked: fileCount,
    last_sync: lastSync.last,
    date_range: dateRange.first && dateRange.last ? `${dateRange.first} to ${dateRange.last}` : "N/A",
    total_input_tokens: totalTokens.input ?? 0,
    total_output_tokens: totalTokens.output ?? 0,
    total_cache_read_tokens: totalTokens.cache_read ?? 0,
    total_cache_creation_tokens: totalTokens.cache_creation ?? 0,
  };
}

export function importDb(db: Database.Database, importPath: string): { imported: number } {
  db.exec(`ATTACH DATABASE '${importPath}' AS import_db`);

  const result = db.exec(`
    INSERT OR IGNORE INTO messages
    SELECT * FROM import_db.messages
  `);

  const countResult = db.prepare("SELECT changes() as count").get() as { count: number };

  // Rebuild sessions after import
  db.exec("DELETE FROM sessions");
  db.exec(`
    INSERT INTO sessions (
      session_id, project, slug, version,
      started_at, ended_at,
      started_at_local, ended_at_local,
      date_local, duration_seconds,
      message_count, error_count,
      total_input, total_output, total_cache_read, total_cache_creation,
      models_used
    )
    SELECT
      session_id, project, slug, version,
      MIN(timestamp), MAX(timestamp),
      MIN(timestamp_local), MAX(timestamp_local),
      MIN(date_local),
      CAST((JULIANDAY(MAX(timestamp)) - JULIANDAY(MIN(timestamp))) * 86400 AS INTEGER),
      COUNT(*),
      SUM(CASE WHEN is_error = 1 THEN 1 ELSE 0 END),
      SUM(input_tokens), SUM(output_tokens),
      SUM(cache_read_input_tokens), SUM(cache_creation_input_tokens),
      (
        SELECT JSON_GROUP_ARRAY(DISTINCT m2.model)
        FROM messages m2
        WHERE m2.session_id = messages.session_id
          AND m2.model IS NOT NULL
          AND m2.is_synthetic = 0
      )
    FROM messages
    WHERE agent_id IS NULL
    GROUP BY session_id
  `);

  db.exec("DETACH DATABASE import_db");

  return { imported: countResult.count };
}
