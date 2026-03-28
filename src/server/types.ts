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
