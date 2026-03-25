import type Database from "better-sqlite3";

export function queryMonthly(db: Database.Database): Record<string, unknown>[] {
  return db.prepare("SELECT * FROM monthly_summary").all() as Record<string, unknown>[];
}
