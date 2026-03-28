import { useCallback } from 'react';
import { McpProvider, useMcp } from './context/McpContext';
import { useSSE } from './hooks/useSSE';
import Sidebar from './components/Sidebar';
import type { SSEStatus, Message } from './types/index';

function AppContent() {
  const { state, dispatch } = useMcp();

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
      dispatch({ type: 'NEW_MESSAGES', messages: payload.messages, conversationKeys: payload.conversationKeys });
    } else if (event === 'poll-status') {
      const payload = data as { active: boolean };
      dispatch({ type: 'POLL_STATUS', active: payload.active });
    }
  }, [dispatch]);

  const handleSSEStatus = useCallback((status: SSEStatus) => {
    if (status === 'reconnecting') dispatch({ type: 'SSE_RECONNECTING' });
    else if (status === 'connected') dispatch({ type: 'SSE_RECONNECTED' });
    else if (status === 'failed') dispatch({ type: 'SSE_FAILED' });
  }, [dispatch]);

  useSSE('/api/events', handleSSEEvent, handleSSEStatus);

  return (
    <div className="flex h-screen bg-white">
      <div className="w-80 border-r border-slate-200 flex flex-col">
        <Sidebar />
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        {(state.status !== 'connected' || state.activeConversation === null) && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <h1 className="text-lg font-semibold text-slate-400">MCP Chat</h1>
              <p className="text-sm text-slate-400">Connect to an AgentDM server to get started</p>
            </div>
          </div>
        )}
      </div>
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
