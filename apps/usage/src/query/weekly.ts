import type Database from "better-sqlite3";

export function queryWeekly(db: Database.Database, limit: number): Record<string, unknown>[] {
  return db.prepare("SELECT * FROM weekly_summary LIMIT ?").all(limit) as Record<string, unknown>[];
}
