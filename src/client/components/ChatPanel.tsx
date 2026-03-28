import { useState, useRef, useEffect, useCallback } from 'react';
import { useMcp } from '../context/McpContext';
import { useApi } from '../hooks/useApi';
import ChatToolbar from './ChatToolbar';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import NewMessagesPill from './NewMessagesPill';
import type { Message } from '../types/index';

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

  function handleClickSent(messageId: string) {
    // For MSG-05: check message status. Full UI in Plan 04; for now log to console.
    api.messageStatus(messageId).then((result) => {
      console.log('Message status:', result);
    });
  }

  // Empty states
  if (state.status !== 'connected') {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-lg font-semibold text-slate-400">MCP Chat</h1>
            <p className="text-sm text-slate-400">Connect to an AgentDM server to get started</p>
          </div>
        </div>
        <MessageInput
          activeConversation={null}
          isConnected={false}
          agentAlias=""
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
            <h1 className="text-lg font-semibold text-slate-400">Select a conversation</h1>
            <p className="text-sm text-slate-400">Choose a channel or agent from the sidebar to start messaging</p>
          </div>
        </div>
        <MessageInput
          activeConversation={null}
          isConnected={true}
          agentAlias={state.agentAlias}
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
              <h2 className="text-lg font-semibold text-slate-400">No messages yet</h2>
              <p className="text-sm text-slate-400">Send a message to start the conversation</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.message_id}
                message={msg}
                onClickSent={msg.direction === 'sent' ? handleClickSent : undefined}
              />
            ))}
          </div>
        )}
        <NewMessagesPill visible={showPill} onClick={scrollToBottom} />
      </div>
      <MessageInput
        activeConversation={activeConversation}
        isConnected={true}
        agentAlias={state.agentAlias}
        onSend={handleSend}
      />
    </div>
  );
}
