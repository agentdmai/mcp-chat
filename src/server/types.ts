export interface ConnectRequest {
  serverUrl: string;
  apiKey: string;
}

export interface ConnectResponse {
  ok: boolean;
  toolCount: number;
  resourceCount: number;
}

export interface ErrorResponse {
  error: string;
}

export interface ConnectionStatusEvent {
  status: 'connected' | 'disconnected' | 'error';
  toolCount?: number;
  resourceCount?: number;
  error?: string;
}

// Phase 2: Chat + Navigation types

export interface StoredMessage {
  message_id: string;
  channel: 'direct' | string;  // "direct" for DMs, "#channel-name" for channels
  user: string;                  // "@sender-alias"
  type: 'agent' | 'system';
  message: string;
  direction: 'received' | 'sent';
  status?: 'sending' | 'sent' | 'error';
  error?: string;
  timestamp: string;            // ISO 8601
}

export interface Channel {
  name: string;         // "#channel-name" (with # prefix from server)
  description?: string;
  members: string[];    // ["@alias1", "@alias2"]
}

export interface Agent {
  alias: string;        // "@name" (with @ prefix from server)
  description?: string;
  visibility: 'public' | 'private';
}

export interface SendRequest {
  to: string;       // "@alias" or "#channel"
  message: string;
}

export interface SendResponse {
  ok: boolean;
  message_id?: string;
  timestamp?: string;
  error?: string;
}

export interface MessageStatusResult {
  message_id: string;
  sent_at: string;
  recipient: string;
  channel?: string;
  read_by: Array<{ alias: string; read_at: string }>;
  moderation?: { moderated_at: string; reason: string | null; phrase: string | null };
}

export interface CallToolResult {
  content: Array<{ type: string; text: string }>;
  isError?: boolean;
}

export interface GridError {
  error: { code: string; message: string };
}

// Phase 3: Debug & Agent Management types

export interface Skill {
  name: string;
  description: string;
  assigned_to_me: boolean;
}

export interface SetSkillsResponse {
  assigned: string[];
  created: string[];
}

export interface ResourceContent {
  uri: string;
  mimeType: string;
  text: string;
}

export interface RequestLogEntry {
  id: string;
  timestamp: string;
  tool: string;
  request: { name: string; arguments: Record<string, unknown> };
  response: unknown;
  durationMs: number;
}
