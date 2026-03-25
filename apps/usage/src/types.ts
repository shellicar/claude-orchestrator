export interface JsonlEntry {
  parentUuid: string | null;
  isSidechain: boolean;
  userType: string;
  cwd: string;
  sessionId: string;
  version: string;
  gitBranch: string;
  slug: string;
  type: "user" | "assistant" | "summary";
  uuid: string;
  timestamp: string;
  requestId?: string;
  agentId?: string;
  isApiErrorMessage?: boolean;
  message: {
    model?: string;
    id?: string;
    role: string;
    content: unknown;
    stop_reason: string | null;
    usage?: UsageData;
    isApiErrorMessage?: boolean;
  };
}

export interface UsageData {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
  cache_creation?: {
    ephemeral_5m_input_tokens: number;
    ephemeral_1h_input_tokens: number;
  };
  server_tool_use?: {
    web_search_requests: number;
    web_fetch_requests: number;
  };
  service_tier: string | null;
}

export interface MessageRow {
  message_id: string;
  uuid: string;
  session_id: string;
  timestamp: string;
  timestamp_local: string;
  date_local: string;
  model: string | null;
  is_error: number;
  is_synthetic: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  cache_creation_ephemeral_5m: number;
  cache_creation_ephemeral_1h: number;
  web_search_requests: number;
  web_fetch_requests: number;
  service_tier: string | null;
  speed: string | null;
  project: string;
  git_branch: string | null;
  version: string | null;
  slug: string | null;
  agent_id: string | null;
  is_sidechain: number;
  source_file: string;
  machine_id: string;
  synced_at: string;
}

export interface SyncState {
  file_path: string;
  file_mtime: number;
  file_size: number;
  last_synced: string;
  messages_count: number;
}

export interface FileInfo {
  path: string;
  mtime: number;
  size: number;
}

export interface ParsedMessage {
  message_id: string;
  uuid: string;
  session_id: string;
  timestamp: string;
  model: string | null;
  is_error: boolean;
  is_synthetic: boolean;
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  cache_creation_ephemeral_5m: number;
  cache_creation_ephemeral_1h: number;
  web_search_requests: number;
  web_fetch_requests: number;
  service_tier: string | null;
  speed: string | null;
  project: string;
  git_branch: string | null;
  version: string | null;
  slug: string | null;
  agent_id: string | null;
  is_sidechain: boolean;
  source_file: string;
}
