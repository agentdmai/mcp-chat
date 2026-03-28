import { useState, useRef, useEffect, useCallback } from 'react';
import { useMcp } from '../context/McpContext';
import { useApi } from '../hooks/useApi';
import ChatToolbar from './ChatToolbar';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import MessageStatusPopup from './MessageStatusPopup';
import NewMessagesPill from './NewMessagesPill';
import JsonDrawer from './JsonDrawer';
import type { Message, MessageStatusResult, RequestLogEntry } from '../types/index';

function getTarget(activeConversation: string): string {
  if (activeConversation.startsWith('channel:')) {
    return activeConversation.slice('channel:'.length);
  }
  if (activeConversation.startsWith('dm:')) {
    return activeConversation.slice('dm:'.length);
  }
  return activeConversation;
}

export default function ChatPanel() {
  const { state, dispatch } = useMcp();
  const api = useApi();
  const messagesRef = useRef<HTMLDivElement>(null);
  const userScrolledUp = useRef(false);
  const [showPill, setShowPill] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const prevMessagesLenRef = useRef(0);
  const [statusPopup, setStatusPopup] = useState<{
    messageId: string;
    status: MessageStatusResult | null;
    loading: boolean;
    error: string | null;
  } | null>(null);
  const [jsonEntry, setJsonEntry] = useState<RequestLogEntry | null>(null);
  const [jsonLoading, setJsonLoading] = useState(false);

  const activeConversation = state.activeConversation;
  const messages: Message[] = activeConversation
    ? state.conversations[activeConversation] || []
    : [];

  // Auto-scroll when messages change
  useEffect(() => {
    if (!userScrolledUp.current && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
    // Show pill if scrolled up and new messages arrived
    if (userScrolledUp.current && messages.length > prevMessagesLenRef.current) {
      setShowPill(true);
    }
    prevMessagesLenRef.current = messages.length;
  }, [messages]);

  // Reset scroll state when conversation changes
  useEffect(() => {
    userScrolledUp.current = false;
    setShowPill(false);
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [activeConversation]);

  const handleScroll = useCallback(() => {
    const el = messagesRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 50;
    userScrolledUp.current = !atBottom;
    if (atBottom) {
      setShowPill(false);
    }
  }, []);

  function scrollToBottom() {
    if (messagesRef.current) {
      messagesRef.current.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' });
    }
    setShowPill(false);
  }

  async function handleSend(text: string) {
    if (!activeConversation) return;
    const tempId = crypto.randomUUID();
    const target = getTarget(activeConversation);
    const optimistic: Message = {
      message_id: tempId,
      channel: target.startsWith('#') ? target : 'direct',
      user: state.agentAlias,
      type: 'agent',
      message: text,
      direction: 'sent',
      status: 'sending',
      timestamp: new Date().toISOString(),
    };
    dispatch({ type: 'MESSAGE_SENDING', conversationKey: activeConversation, message: optimistic });
    try {
      const result = await api.sendMessage(target, text);
      if (result.ok) {
        dispatch({
          type: 'MESSAGE_SENT',
          tempId,
          message: {
            ...optimistic,
            message_id: result.message_id || tempId,
            status: 'sent',
            timestamp: result.timestamp || optimistic.timestamp,
            requestId: result.requestId,
          },
        });
      } else {
        dispatch({ type: 'MESSAGE_ERROR', tempId, error: result.error || 'Send failed' });
      }
    } catch (err) {
      dispatch({ type: 'MESSAGE_ERROR', tempId, error: (err as Error).message });
    }
  }

  async function handleRefresh() {
    setIsRefreshing(true);
    try {
      await api.refreshMessages();
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleTogglePoll(active: boolean) {
    if (active) await api.startPoll();
    else await api.stopPoll();
  }

  async function handleClickSent(messageId: string) {
    setStatusPopup({ messageId, status: null, loading: true, error: null });
    try {
      const result = await api.messageStatus(messageId);
      if ('error' in result && result.error) {
        setStatusPopup(prev => prev ? { ...prev, loading: false, error: result.error! } : null);
      } else {
        setStatusPopup(prev => prev ? { ...prev, loading: false, status: result as MessageStatusResult } : null);
      }
    } catch (err) {
      setStatusPopup(prev => prev ? { ...prev, loading: false, error: (err as Error).message } : null);
    }
  }

  async function handleRetry(message: Message) {
    if (!state.activeConversation) return;
    const target = getTarget(state.activeConversation);
    dispatch({ type: 'MESSAGE_SENDING', conversationKey: state.activeConversation, message: { ...message, status: 'sending', error: undefined } });
    try {
      const result = await api.sendMessage(target, message.message);
      if (result.ok) {
        dispatch({ type: 'MESSAGE_SENT', tempId: message.message_id, message: { ...message, message_id: result.message_id || message.message_id, status: 'sent' } });
      } else {
        dispatch({ type: 'MESSAGE_ERROR', tempId: message.message_id, error: result.error || 'Send failed' });
      }
    } catch (err) {
      dispatch({ type: 'MESSAGE_ERROR', tempId: message.message_id, error: (err as Error).message });
    }
  }

  async function handleShowJson(requestId: string) {
    setJsonLoading(true);
    setJsonEntry(null);
    try {
      const result = await api.getDebugLogById(requestId);
      setJsonEntry(result.entry);
    } finally {
      setJsonLoading(false);
    }
  }

  async function handleShowLastJson() {
    setJsonLoading(true);
    setJsonEntry(null);
    try {
      const result = await api.getLastDebugLog();
      setJsonEntry(result.entry);
    } finally {
      setJsonLoading(false);
    }
  }

  function handleCloseJson() {
    setJsonEntry(null);
    setJsonLoading(false);
  }

  // Empty states
  if (state.status !== 'connected') {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-lg font-semibold text-muted-foreground">MCP Chat</h1>
            <p className="text-sm text-muted-foreground">Connect to an AgentDM server to get started</p>
          </div>
        </div>
        <MessageInput
          activeConversation={null}
          isConnected={false}
          onSend={handleSend}
        />
      </div>
    );
  }

  if (!activeConversation) {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-lg font-semibold text-muted-foreground">Select a conversation</h1>
            <p className="text-sm text-muted-foreground">Choose a channel or agent from the sidebar to start messaging</p>
          </div>
        </div>
        <MessageInput
          activeConversation={null}
          isConnected={true}
          onSend={handleSend}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <ChatToolbar
        activeConversation={activeConversation}
        polling={state.polling}
        onRefresh={handleRefresh}
        onTogglePoll={handleTogglePoll}
        isRefreshing={isRefreshing}
        onShowLastJson={handleShowLastJson}
        hasDebugData={true}
      />
      <div
        className="flex-1 overflow-y-auto p-6 relative"
        ref={messagesRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center h-full">
            <div className="text-center">
              <h2 className="text-lg font-semibold text-muted-foreground">No messages yet</h2>
              <p className="text-sm text-muted-foreground">Send a message to start the conversation</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {messages.map((msg) => (
              <div key={msg.message_id} className="relative">
                <MessageBubble
                  message={msg}
                  onClickSent={msg.direction === 'sent' ? handleClickSent : undefined}
                  onRetry={msg.direction === 'sent' && msg.status === 'error' ? handleRetry : undefined}
                  onShowJson={handleShowJson}
                />
                {statusPopup && statusPopup.messageId === msg.message_id && (
                  <MessageStatusPopup
                    status={statusPopup.status}
                    loading={statusPopup.loading}
                    error={statusPopup.error}
                    onClose={() => setStatusPopup(null)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
        <NewMessagesPill visible={showPill} onClick={scrollToBottom} />
      </div>
      <MessageInput
        activeConversation={activeConversation}
        isConnected={true}
        onSend={handleSend}
      />
      <JsonDrawer entry={jsonEntry} loading={jsonLoading} onClose={handleCloseJson} />
    </div>
  );
}
