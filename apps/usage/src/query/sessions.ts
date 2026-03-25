import type Database from "better-sqlite3";

export function querySessions(
  db: Database.Database,
  options: { limit: number; project?: string },
): Record<string, unknown>[] {
  if (options.project) {
    return db.prepare(
      "SELECT * FROM sessions WHERE project LIKE ? ORDER BY started_at DESC LIMIT ?"
    ).all(`%${options.project}%`, options.limit) as Record<string, unknown>[];
  }
  return db.prepare(
    "SELECT * FROM sessions ORDER BY started_at DESC LIMIT ?"
  ).all(options.limit) as Record<string, unknown>[];
}
