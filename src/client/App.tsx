import { useCallback, useEffect } from 'react';
import { McpProvider, useMcp } from './context/McpContext';
import { useSSE } from './hooks/useSSE';
import { useApi } from './hooks/useApi';
import Sidebar from './components/Sidebar';
import ChatPanel from './components/ChatPanel';
import type { SSEStatus, Message } from './types/index';
import './styles/json-highlight.css';

function AppContent() {
  const { state, dispatch } = useMcp();
  const api = useApi();

  // Check push status once on connect
  useEffect(() => {
    if (state.status !== 'connected') return;
    let cancelled = false;
    api.getPushStatus().then((result) => {
      if (!cancelled) {
        dispatch({ type: 'SET_PUSH_STATUS', status: result.active ? 'active' : 'unknown' });
      }
    }).catch(() => { /* ignore push status errors */ });
    return () => { cancelled = true; };
  }, [state.status]);

  const handleSSEEvent = useCallback((event: string, data: unknown) => {
    if (event === 'connection-status') {
      const payload = data as { status: string; toolCount?: number; resourceCount?: number; error?: string };
      if (payload.status === 'connected' && payload.toolCount !== undefined && payload.resourceCount !== undefined) {
        dispatch({ type: 'CONNECTED', toolCount: payload.toolCount, resourceCount: payload.resourceCount });
      } else if (payload.status === 'disconnected') {
        dispatch({ type: 'DISCONNECTED' });
      } else if (payload.status === 'error') {
        dispatch({ type: 'ERROR', error: payload.error || 'Connection error' });
      }
    } else if (event === 'new-messages') {
      const payload = data as { messages: Message[]; conversationKeys: string[] };
      dispatch({ type: 'NEW_MESSAGES', messages: payload.messages });
    } else if (event === 'poll-status') {
      const payload = data as { active: boolean };
      dispatch({ type: 'POLL_STATUS', active: payload.active });
    } else if (event === 'poll-error') {
      const payload = data as { error: string };
      dispatch({ type: 'POLL_ERROR', error: payload.error });
    }
  }, [dispatch]);

  const handleSSEStatus = useCallback((status: SSEStatus) => {
    if (status === 'reconnecting') dispatch({ type: 'SSE_RECONNECTING' });
    else if (status === 'connected') dispatch({ type: 'SSE_RECONNECTED' });
    else if (status === 'failed') dispatch({ type: 'SSE_FAILED' });
  }, [dispatch]);

  useSSE('/api/events', handleSSEEvent, handleSSEStatus);

  return (
    <div className="flex h-screen bg-background text-foreground">
      <div className="w-80 border-r border-border flex flex-col bg-card">
        <Sidebar />
      </div>
      <ChatPanel />
    </div>
  );
}

export default function App() {
  return (
    <McpProvider>
      <AppContent />
    </McpProvider>
  );
}
