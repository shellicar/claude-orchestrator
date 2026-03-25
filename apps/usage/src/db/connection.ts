import Database from "better-sqlite3";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { createSchema } from "./schema.js";

const DEFAULT_DB_DIR = path.join(os.homedir(), ".claude", "usage");
const DEFAULT_DB_PATH = path.join(DEFAULT_DB_DIR, "claude-usage.db");

export function getDb(dbPath?: string): Database.Database {
  const resolvedPath = dbPath ?? DEFAULT_DB_PATH;
  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(resolvedPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  createSchema(db);
  return db;
}

export function getDbPath(): string {
  return DEFAULT_DB_PATH;
}
