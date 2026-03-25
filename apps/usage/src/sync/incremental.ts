import type Database from "better-sqlite3";
import type { FileInfo, SyncState } from "../types.js";

export function getChangedFiles(db: Database.Database, files: FileInfo[]): FileInfo[] {
  const stmt = db.prepare("SELECT file_mtime, file_size FROM sync_state WHERE file_path = ?");
  const changed: FileInfo[] = [];

  for (const file of files) {
    const row = stmt.get(file.path) as { file_mtime: number; file_size: number } | undefined;
    if (!row || row.file_mtime !== file.mtime || row.file_size !== file.size) {
      changed.push(file);
    }
  }

  return changed;
}

export function updateSyncState(
  db: Database.Database,
  file: FileInfo,
  messagesCount: number,
): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO sync_state (file_path, file_mtime, file_size, last_synced, messages_count)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(file.path, file.mtime, file.size, new Date().toISOString(), messagesCount);
}
