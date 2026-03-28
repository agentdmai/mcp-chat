import { createContext, useContext, useReducer, type ReactNode, type Dispatch } from 'react';
import type { McpState, McpAction, Message } from '../types/index';

const initialState: McpState = {
  status: 'disconnected',
  sseStatus: 'connected',
  serverUrl: '',
  toolCount: 0,
  resourceCount: 0,
  error: null,
  channels: [],
  agents: [],
  conversations: {},
  activeConversation: null,
  polling: false,
  agentAlias: '',
  skills: [],
  resourceUris: [],
  jsonDrawer: null,
  pushStatus: 'unknown',
};

function getConversationKey(msg: Message): string {
  if (msg.channel === 'direct') {
    return `dm:${msg.user}`;
  }
  return `channel:${msg.channel}`;
}

function mcpReducer(state: McpState, action: McpAction): McpState {
  switch (action.type) {
    case 'CONNECTING':
      return { ...state, status: 'connecting', serverUrl: action.url, error: null };
    case 'CONNECTED':
      return { ...state, status: 'connected', toolCount: action.toolCount, resourceCount: action.resourceCount, error: null };
    case 'DISCONNECTED':
      return {
        ...state,
        status: 'disconnected',
        serverUrl: '',
        toolCount: 0,
        resourceCount: 0,
        error: null,
        channels: [],
        agents: [],
        conversations: {},
        activeConversation: null,
        polling: false,
        agentAlias: '',
        skills: [],
        resourceUris: [],
        jsonDrawer: null,
        pushStatus: 'unknown',
      };
    case 'ERROR':
      return { ...state, status: 'error', error: action.error };
    case 'SSE_RECONNECTING':
      return { ...state, sseStatus: 'reconnecting' };
    case 'SSE_RECONNECTED':
      return { ...state, sseStatus: 'connected' };
    case 'SSE_FAILED':
      return { ...state, sseStatus: 'failed' };
    case 'SET_CHANNELS':
      return { ...state, channels: action.channels };
    case 'SET_AGENTS':
      return { ...state, agents: action.agents };
    case 'SET_ACTIVE_CONVERSATION':
      return { ...state, activeConversation: action.key };
    case 'NEW_MESSAGES': {
      const updated = { ...state.conversations };
      for (const msg of action.messages) {
        const key = getConversationKey(msg);
        const existing = updated[key] || [];
        if (!existing.some((m) => m.message_id === msg.message_id)) {
          updated[key] = [...existing, msg];
        }
      }
      return { ...state, conversations: updated };
    }
    case 'MESSAGE_SENDING': {
      const key = action.conversationKey;
      const existing = state.conversations[key] || [];
      return {
        ...state,
        conversations: { ...state.conversations, [key]: [...existing, action.message] },
      };
    }
    case 'MESSAGE_SENT': {
      const updated = { ...state.conversations };
      for (const key of Object.keys(updated)) {
        const idx = updated[key].findIndex((m) => m.message_id === action.tempId);
        if (idx !== -1) {
          const copy = [...updated[key]];
          copy[idx] = action.message;
          updated[key] = copy;
          break;
        }
      }
      return { ...state, conversations: updated };
    }
    case 'MESSAGE_ERROR': {
      const updated = { ...state.conversations };
      for (const key of Object.keys(updated)) {
        const idx = updated[key].findIndex((m) => m.message_id === action.tempId);
        if (idx !== -1) {
          const copy = [...updated[key]];
          copy[idx] = { ...copy[idx], status: 'error', error: action.error };
          updated[key] = copy;
          break;
        }
      }
      return { ...state, conversations: updated };
    }
    case 'POLL_STATUS':
      return { ...state, polling: action.active };
    case 'SET_AGENT_ALIAS':
      return { ...state, agentAlias: action.alias };
    // Phase 3
    case 'SET_SKILLS':
      return { ...state, skills: action.skills };
    case 'SET_RESOURCE_URIS':
      return { ...state, resourceUris: action.uris };
    case 'OPEN_JSON_DRAWER':
      return { ...state, jsonDrawer: { open: true, requestId: action.requestId || null } };
    case 'CLOSE_JSON_DRAWER':
      return { ...state, jsonDrawer: null };
    case 'SET_PUSH_STATUS':
      return { ...state, pushStatus: action.status };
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
