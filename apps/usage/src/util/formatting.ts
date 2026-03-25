interface Column {
  key: string;
  label: string;
  align?: "left" | "right";
  format?: (value: unknown) => string;
}

function formatNumber(val: unknown): string {
  if (val === null || val === undefined) return "";
  return Number(val).toLocaleString();
}

export function defaultColumns(): Column[] {
  return [
    { key: "date_local", label: "Date", align: "left" },
    { key: "messages", label: "Messages", align: "right", format: formatNumber },
    { key: "input_tokens", label: "Input", align: "right", format: formatNumber },
    { key: "output_tokens", label: "Output", align: "right", format: formatNumber },
    { key: "cache_read", label: "Cache Read", align: "right", format: formatNumber },
    { key: "cache_creation", label: "Cache Create", align: "right", format: formatNumber },
  ];
}

export function printTable(rows: Record<string, unknown>[], columns?: Column[]): void {
  if (rows.length === 0) {
    console.log("No data found.");
    return;
  }

  const cols = columns ?? inferColumns(rows);

  // Calculate column widths
  const widths = cols.map((col) => {
    const headerWidth = col.label.length;
    const maxDataWidth = rows.reduce((max, row) => {
      const formatted = col.format ? col.format(row[col.key]) : String(row[col.key] ?? "");
      return Math.max(max, formatted.length);
    }, 0);
    return Math.max(headerWidth, maxDataWidth);
  });

  // Print header
  const header = cols.map((col, i) => {
    const align = col.align ?? "left";
    return align === "right" ? col.label.padStart(widths[i]) : col.label.padEnd(widths[i]);
  }).join("  ");
  console.log(header);

  // Print separator
  console.log(widths.map((w) => "─".repeat(w)).join("──"));

  // Print rows
  for (const row of rows) {
    const line = cols.map((col, i) => {
      const val = col.format ? col.format(row[col.key]) : String(row[col.key] ?? "");
      const align = col.align ?? "left";
      return align === "right" ? val.padStart(widths[i]) : val.padEnd(widths[i]);
    }).join("  ");
    console.log(line);
  }
}

function inferColumns(rows: Record<string, unknown>[]): Column[] {
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const isNumeric = rows.every((r) => {
      const v = r[key];
      return v === null || v === undefined || typeof v === "number";
    });
    return {
      key,
      label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      align: isNumeric ? "right" as const : "left" as const,
      format: isNumeric ? formatNumber : undefined,
    };
  });
}

export function printJson(rows: unknown[]): void {
  console.log(JSON.stringify(rows, null, 2));
}
