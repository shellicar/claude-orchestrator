import type Database from "better-sqlite3";

export function queryDaily(db: Database.Database, limit: number): Record<string, unknown>[] {
  return db.prepare("SELECT * FROM daily_summary LIMIT ?").all(limit) as Record<string, unknown>[];
}
