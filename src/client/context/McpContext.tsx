import { createContext, useContext, useReducer, type ReactNode, type Dispatch } from 'react';
import type { McpState, McpAction } from '../types/index';

const initialState: McpState = {
  status: 'disconnected',
  sseStatus: 'connected',
  serverUrl: '',
  toolCount: 0,
  resourceCount: 0,
  error: null,
};

function mcpReducer(state: McpState, action: McpAction): McpState {
  switch (action.type) {
    case 'CONNECTING':
      return { ...state, status: 'connecting', serverUrl: action.url, error: null };
    case 'CONNECTED':
      return { ...state, status: 'connected', toolCount: action.toolCount, resourceCount: action.resourceCount, error: null };
    case 'DISCONNECTED':
      return { ...state, status: 'disconnected', serverUrl: '', toolCount: 0, resourceCount: 0, error: null };
    case 'ERROR':
      return { ...state, status: 'error', error: action.error };
    case 'SSE_RECONNECTING':
      return { ...state, sseStatus: 'reconnecting' };
    case 'SSE_RECONNECTED':
      return { ...state, sseStatus: 'connected' };
    case 'SSE_FAILED':
      return { ...state, sseStatus: 'failed' };
    default:
      return state;
  }
}

const McpContext = createContext<{ state: McpState; dispatch: Dispatch<McpAction> } | null>(null);

export function McpProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(mcpReducer, initialState);
  return (
    <McpContext.Provider value={{ state, dispatch }}>
      {children}
    </McpContext.Provider>
  );
}

export function useMcp() {
  const ctx = useContext(McpContext);
  if (!ctx) throw new Error('useMcp must be used within McpProvider');
  return ctx;
}
