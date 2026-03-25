import fs from "node:fs";
import readline from "node:readline";
import type { ParsedMessage, JsonlEntry } from "../types.js";

export async function parseJsonlFile(filePath: string): Promise<ParsedMessage[]> {
  const seen = new Map<string, ParsedMessage>();

  const stream = fs.createReadStream(filePath, { encoding: "utf-8" });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  for await (const line of rl) {
    if (!line.trim()) continue;

    let entry: JsonlEntry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }

    if (entry.type !== "assistant") continue;

    const msg = entry.message;
    if (!msg) continue;

    // message_id is msg.id — the API-level message ID
    const messageId = msg.id;
    if (!messageId) continue;

    // Deduplicate: keep first entry per message_id
    if (seen.has(messageId)) continue;

    const usage = msg.usage;
    const model = msg.model ?? null;

    seen.set(messageId, {
      message_id: messageId,
      uuid: entry.uuid,
      session_id: entry.sessionId,
      timestamp: entry.timestamp,
      model,
      is_error: entry.isApiErrorMessage === true || (msg as Record<string, unknown>).isApiErrorMessage === true,
      is_synthetic: model === "<synthetic>",
      input_tokens: usage?.input_tokens ?? 0,
      output_tokens: usage?.output_tokens ?? 0,
      cache_read_input_tokens: usage?.cache_read_input_tokens ?? 0,
      cache_creation_input_tokens: usage?.cache_creation_input_tokens ?? 0,
      cache_creation_ephemeral_5m: usage?.cache_creation?.ephemeral_5m_input_tokens ?? 0,
      cache_creation_ephemeral_1h: usage?.cache_creation?.ephemeral_1h_input_tokens ?? 0,
      web_search_requests: usage?.server_tool_use?.web_search_requests ?? 0,
      web_fetch_requests: usage?.server_tool_use?.web_fetch_requests ?? 0,
      service_tier: usage?.service_tier ?? null,
      speed: (entry as unknown as Record<string, unknown>).speed as string | null ?? null,
      project: entry.cwd,
      git_branch: entry.gitBranch ?? null,
      version: entry.version ?? null,
      slug: entry.slug ?? null,
      agent_id: entry.agentId ?? null,
      is_sidechain: entry.isSidechain === true,
      source_file: filePath,
    });
  }

  return Array.from(seen.values());
}
