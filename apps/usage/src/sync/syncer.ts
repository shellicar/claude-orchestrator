import type Database from "better-sqlite3";
import os from "node:os";
import { scanJsonlFiles } from "./scanner.js";
import { parseJsonlFile } from "./parser.js";
import { getChangedFiles } from "./incremental.js";
import { utcToLocal } from "../util/timezone.js";
import type { ParsedMessage, FileInfo } from "../types.js";

const HOSTNAME = os.hostname();

export interface SyncResult {
  filesScanned: number;
  filesChanged: number;
  filesSkipped: number;
  messagesInserted: number;
  sessionsRebuilt: number;
}

interface ParsedFile {
  file: FileInfo;
  messages: ParsedMessage[];
}

export async function sync(
  db: Database.Database,
  options: { force?: boolean; verbose?: boolean } = {},
): Promise<SyncResult> {
  const allFiles = scanJsonlFiles();
  const filesToProcess = options.force ? allFiles : getChangedFiles(db, allFiles);
  const skipped = allFiles.length - filesToProcess.length;

  if (options.verbose) {
    console.log(`Found ${allFiles.length} JSONL files, ${filesToProcess.length} changed, ${skipped} unchanged`);
  }

  // Parse all files first (async), then insert in a single sync transaction
  const parsed: ParsedFile[] = [];
  for (const file of filesToProcess) {
    if (options.verbose) {
      console.log(`  Processing: ${file.path}`);
    }
    const messages = await parseJsonlFile(file.path);
    parsed.push({ file, messages });
  }

  let totalMessages = 0;

  const upsertStmt = db.prepare(`
    INSERT OR REPLACE INTO messages (
      message_id, uuid, session_id, timestamp, timestamp_local, date_local,
      model, is_error, is_synthetic,
      input_tokens, output_tokens, cache_read_input_tokens,
      cache_creation_input_tokens, cache_creation_ephemeral_5m, cache_creation_ephemeral_1h,
      web_search_requests, web_fetch_requests,
      service_tier, speed, project, git_branch, version, slug,
      agent_id, is_sidechain, source_file, machine_id, synced_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?
    )
  `);

  const syncStateStmt = db.prepare(`
    INSERT OR REPLACE INTO sync_state (file_path, file_mtime, file_size, last_synced, messages_count)
    VALUES (?, ?, ?, ?, ?)
  `);

  const syncTransaction = db.transaction(() => {
    const now = new Date().toISOString();

    for (const { file, messages } of parsed) {
      for (const msg of messages) {
        const { timestampLocal, dateLocal } = utcToLocal(msg.timestamp);

        upsertStmt.run(
          msg.message_id,
          msg.uuid,
          msg.session_id,
          msg.timestamp,
          timestampLocal,
          dateLocal,
          msg.model,
          msg.is_error ? 1 : 0,
          msg.is_synthetic ? 1 : 0,
          msg.input_tokens,
          msg.output_tokens,
          msg.cache_read_input_tokens,
          msg.cache_creation_input_tokens,
          msg.cache_creation_ephemeral_5m,
          msg.cache_creation_ephemeral_1h,
          msg.web_search_requests,
          msg.web_fetch_requests,
          msg.service_tier,
          msg.speed,
          msg.project,
          msg.git_branch,
          msg.version,
          msg.slug,
          msg.agent_id,
          msg.is_sidechain ? 1 : 0,
          msg.source_file,
          HOSTNAME,
          now,
        );
      }

      syncStateStmt.run(file.path, file.mtime, file.size, now, messages.length);
      totalMessages += messages.length;
    }

    // Rebuild sessions table
    rebuildSessions(db);
  });

  syncTransaction();

  const sessionsCount = (db.prepare("SELECT COUNT(*) as count FROM sessions").get() as { count: number }).count;

  return {
    filesScanned: allFiles.length,
    filesChanged: filesToProcess.length,
    filesSkipped: skipped,
    messagesInserted: totalMessages,
    sessionsRebuilt: sessionsCount,
  };
}

function rebuildSessions(db: Database.Database): void {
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
      session_id,
      project,
      slug,
      version,
      MIN(timestamp) as started_at,
      MAX(timestamp) as ended_at,
      MIN(timestamp_local) as started_at_local,
      MAX(timestamp_local) as ended_at_local,
      MIN(date_local) as date_local,
      CAST((JULIANDAY(MAX(timestamp)) - JULIANDAY(MIN(timestamp))) * 86400 AS INTEGER) as duration_seconds,
      COUNT(*) as message_count,
      SUM(CASE WHEN is_error = 1 THEN 1 ELSE 0 END) as error_count,
      SUM(input_tokens) as total_input,
      SUM(output_tokens) as total_output,
      SUM(cache_read_input_tokens) as total_cache_read,
      SUM(cache_creation_input_tokens) as total_cache_creation,
      (
        SELECT JSON_GROUP_ARRAY(DISTINCT m2.model)
        FROM messages m2
        WHERE m2.session_id = messages.session_id
          AND m2.model IS NOT NULL
          AND m2.is_synthetic = 0
      ) as models_used
    FROM messages
    WHERE agent_id IS NULL
    GROUP BY session_id
  `);
}
