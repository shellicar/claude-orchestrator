import { Command } from "commander";
import { getDb, getDbPath } from "./db/connection.js";
import { sync } from "./sync/syncer.js";
import { queryDaily } from "./query/daily.js";
import { queryWeekly } from "./query/weekly.js";
import { queryMonthly } from "./query/monthly.js";
import { querySessions } from "./query/sessions.js";
import { queryProjects } from "./query/projects.js";
import { queryRaw, queryModels, queryStatus, importDb } from "./query/raw.js";
import { printTable, printJson } from "./util/formatting.js";

const program = new Command();

program
  .name("claude-usage")
  .description("Sync and query Claude Code usage data")
  .version("1.0.0");

program
  .command("sync")
  .description("Sync JSONL transcript files to SQLite")
  .option("-f, --force", "Force re-sync of all files")
  .option("-v, --verbose", "Show detailed progress")
  .action(async (opts) => {
    const db = getDb();
    try {
      const result = await sync(db, { force: opts.force, verbose: opts.verbose });
      console.log(`Sync complete:`);
      console.log(`  Files scanned: ${result.filesScanned}`);
      console.log(`  Files synced:  ${result.filesChanged}`);
      console.log(`  Files skipped: ${result.filesSkipped}`);
      console.log(`  Messages:      ${result.messagesInserted}`);
      console.log(`  Sessions:      ${result.sessionsRebuilt}`);
    } finally {
      db.close();
    }
  });

program
  .command("daily")
  .description("Show daily usage summary")
  .option("-n <days>", "Number of days to show", "14")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const rows = queryDaily(db, parseInt(opts.n));
      opts.json ? printJson(rows) : printTable(rows);
    } finally {
      db.close();
    }
  });

program
  .command("weekly")
  .description("Show weekly usage summary")
  .option("-n <weeks>", "Number of weeks to show", "8")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const rows = queryWeekly(db, parseInt(opts.n));
      opts.json ? printJson(rows) : printTable(rows);
    } finally {
      db.close();
    }
  });

program
  .command("monthly")
  .description("Show monthly usage summary")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const rows = queryMonthly(db);
      opts.json ? printJson(rows) : printTable(rows);
    } finally {
      db.close();
    }
  });

program
  .command("sessions")
  .description("Show session details")
  .option("-n <limit>", "Number of sessions to show", "20")
  .option("-p, --project <project>", "Filter by project path")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const rows = querySessions(db, { limit: parseInt(opts.n), project: opts.project });
      opts.json ? printJson(rows) : printTable(rows);
    } finally {
      db.close();
    }
  });

program
  .command("projects")
  .description("Show per-project usage summary")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const rows = queryProjects(db);
      opts.json ? printJson(rows) : printTable(rows);
    } finally {
      db.close();
    }
  });

program
  .command("models")
  .description("Show per-model usage breakdown")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const rows = queryModels(db);
      opts.json ? printJson(rows) : printTable(rows);
    } finally {
      db.close();
    }
  });

program
  .command("query")
  .description("Execute raw SQL query")
  .argument("<sql>", "SQL query to execute")
  .option("--json", "Output as JSON")
  .action((sql, opts) => {
    const db = getDb();
    try {
      const rows = queryRaw(db, sql);
      if (opts.json) {
        printJson(rows);
      } else {
        printTable(rows as Record<string, unknown>[]);
      }
    } finally {
      db.close();
    }
  });

program
  .command("status")
  .description("Show database stats and last sync info")
  .option("--json", "Output as JSON")
  .action((opts) => {
    const db = getDb();
    try {
      const status = queryStatus(db);
      if (opts.json) {
        printJson([status]);
      } else {
        console.log("Claude Usage Database Status");
        console.log("═".repeat(40));
        for (const [key, value] of Object.entries(status)) {
          const label = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          const formatted = typeof value === "number" ? value.toLocaleString() : String(value ?? "N/A");
          console.log(`  ${label.padEnd(28)} ${formatted}`);
        }
        console.log();
        console.log(`Database: ${getDbPath()}`);
      }
    } finally {
      db.close();
    }
  });

program
  .command("import")
  .description("Import messages from another database")
  .argument("<db-file>", "Path to SQLite database to import from")
  .action((dbFile) => {
    const db = getDb();
    try {
      const result = importDb(db, dbFile);
      console.log(`Import complete: ${result.imported} new messages imported`);
    } finally {
      db.close();
    }
  });

program.parse();
