export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
export type SSEStatus = 'connected' | 'reconnecting' | 'failed';

export interface McpState {
  status: ConnectionStatus;
  sseStatus: SSEStatus;
  serverUrl: string;
  toolCount: number;
  resourceCount: number;
  error: string | null;
}

export type McpAction =
  | { type: 'CONNECTING'; url: string }
  | { type: 'CONNECTED'; toolCount: number; resourceCount: number }
  | { type: 'DISCONNECTED' }
  | { type: 'ERROR'; error: string }
  | { type: 'SSE_RECONNECTING' }
  | { type: 'SSE_RECONNECTED' }
  | { type: 'SSE_FAILED' };
