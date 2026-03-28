import { useRef, useState, type KeyboardEvent, type ChangeEvent } from 'react';

interface MessageInputProps {
  activeConversation: string | null;
  isConnected: boolean;
  agentAlias: string;
  onSend: (text: string) => void;
}

export default function MessageInput({ activeConversation, isConnected, onSend }: MessageInputProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isDisabled = !activeConversation || !isConnected;

  function getPlaceholder(): string {
    if (!isConnected) return 'Connect to send messages...';
    if (!activeConversation) return 'Select a conversation...';
    if (activeConversation.startsWith('channel:')) {
      const name = activeConversation.slice('channel:'.length);
      return `Message ${name}...`;
    }
    if (activeConversation.startsWith('dm:')) {
      const alias = activeConversation.slice('dm:'.length);
      return `Message @${alias}...`;
    }
    return 'Type a message...';
  }

  function handleChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    // Auto-grow
    const ta = e.target;
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || isDisabled) return;
    onSend(trimmed);
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  return (
    <div className="border-t border-slate-200 bg-slate-50">
      <div className="flex items-end gap-2 p-4">
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={isDisabled}
          placeholder={getPlaceholder()}
          aria-label="Message input"
          className="flex-1 resize-none rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 max-h-[6rem] overflow-y-auto disabled:opacity-50 disabled:cursor-not-allowed"
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || isDisabled}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Send
        </button>
      </div>
    </div>
  );
}
