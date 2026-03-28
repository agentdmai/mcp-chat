export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
export type SSEStatus = 'connected' | 'reconnecting' | 'failed';

// Phase 2 types
export interface Message {
  message_id: string;
  channel: 'direct' | string;
  user: string;
  type: 'agent' | 'system';
  message: string;
  direction: 'received' | 'sent';
  status?: 'sending' | 'sent' | 'error';
  error?: string;
  timestamp: string;
  requestId?: string;
}

export interface Channel {
  name: string;
  description?: string;
  members: string[];
}

export interface Agent {
  alias: string;
  description?: string;
  visibility: 'public' | 'private';
}

export interface MessageStatusResult {
  message_id: string;
  sent_at: string;
  recipient: string;
  channel?: string;
  read_by: Array<{ alias: string; read_at: string }>;
  moderation?: { moderated_at: string; reason: string | null; phrase: string | null };
}

// Phase 3: Debug & Agent Management types

export interface Skill {
  name: string;
  description: string;
  assigned_to_me: boolean;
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

export interface McpState {
  // Phase 1
  status: ConnectionStatus;
  sseStatus: SSEStatus;
  serverUrl: string;
  toolCount: number;
  resourceCount: number;
  error: string | null;
  // Phase 2
  channels: Channel[];
  agents: Agent[];
  conversations: Record<string, Message[]>;
  activeConversation: string | null;
  polling: boolean;
  agentAlias: string;
  // Phase 3
  skills: Skill[];
  resourceUris: string[];
  jsonDrawer: { open: boolean; requestId: string | null } | null;
  pushStatus: 'unknown' | 'active';
}

export type McpAction =
  | { type: 'CONNECTING'; url: string }
  | { type: 'CONNECTED'; toolCount: number; resourceCount: number }
  | { type: 'DISCONNECTED' }
  | { type: 'ERROR'; error: string }
  | { type: 'SSE_RECONNECTING' }
  | { type: 'SSE_RECONNECTED' }
  | { type: 'SSE_FAILED' }
  | { type: 'SET_CHANNELS'; channels: Channel[] }
  | { type: 'SET_AGENTS'; agents: Agent[] }
  | { type: 'SET_ACTIVE_CONVERSATION'; key: string }
  | { type: 'NEW_MESSAGES'; messages: Message[]; conversationKeys: string[] }
  | { type: 'MESSAGE_SENDING'; conversationKey: string; message: Message }
  | { type: 'MESSAGE_SENT'; tempId: string; message: Message }
  | { type: 'MESSAGE_ERROR'; tempId: string; error: string }
  | { type: 'POLL_STATUS'; active: boolean }
  | { type: 'SET_AGENT_ALIAS'; alias: string }
  // Phase 3
  | { type: 'SET_SKILLS'; skills: Skill[] }
  | { type: 'SET_RESOURCE_URIS'; uris: string[] }
  | { type: 'OPEN_JSON_DRAWER'; requestId?: string }
  | { type: 'CLOSE_JSON_DRAWER' }
  | { type: 'SET_PUSH_STATUS'; status: 'unknown' | 'active' };
