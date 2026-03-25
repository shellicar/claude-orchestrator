import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { FileInfo } from "../types.js";

const PROJECTS_DIR = path.join(os.homedir(), ".claude", "projects");

export function scanJsonlFiles(): FileInfo[] {
  const files: FileInfo[] = [];
  scanDir(PROJECTS_DIR, files);
  return files;
}

function scanDir(dir: string, files: FileInfo[]): void {
  if (!fs.existsSync(dir)) return;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Recurse into subdirectories (for subagent files)
      scanDir(fullPath, files);
    } else if (entry.name.endsWith(".jsonl")) {
      const stat = fs.statSync(fullPath);
      files.push({
        path: fullPath,
        mtime: stat.mtimeMs,
        size: stat.size,
      });
    }
  }
}
