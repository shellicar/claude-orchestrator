import type Database from "better-sqlite3";

export function queryProjects(db: Database.Database): Record<string, unknown>[] {
  return db.prepare("SELECT * FROM project_summary").all() as Record<string, unknown>[];
}
