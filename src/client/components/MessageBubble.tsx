import { AlertCircle, Code2 } from 'lucide-react';
import type { Message } from '../types/index';

function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

interface MessageBubbleProps {
  message: Message;
  onClickSent?: (messageId: string) => void;
  onRetry?: (message: Message) => void;
  onShowJson?: (requestId: string) => void;
}

export default function MessageBubble({ message, onClickSent, onRetry, onShowJson }: MessageBubbleProps) {
  const isOutgoing = message.direction === 'sent';
  const isError = message.error || (message.type === 'system' && message.direction === 'received');
  const isSending = message.status === 'sending';
  const hasSendError = isOutgoing && message.status === 'error';

  // Error bubble (MCP tool errors, MSG-07)
  if (!isOutgoing && isError) {
    return (
      <div className="mr-auto max-w-[70%]">
        <div className="px-4 py-2 bg-destructive/10 text-destructive border border-destructive/20 rounded-2xl rounded-bl-sm">
          <span className="text-sm flex items-start gap-1.5">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span className="whitespace-pre-wrap">{message.message}</span>
          </span>
        </div>
        <time
          className="text-xs mt-1 block text-muted-foreground"
          dateTime={message.timestamp}
          title={message.timestamp}
        >
          {formatRelativeTime(message.timestamp)}
        </time>
      </div>
    );
  }

  // Outgoing (sent) bubble
  if (isOutgoing) {
    return (
      <div className="ml-auto max-w-[70%]">
        <div
          className={`px-4 py-2 bg-primary text-primary-foreground rounded-2xl rounded-br-sm ${hasSendError ? 'opacity-70' : ''} ${onClickSent ? 'cursor-pointer' : ''}`}
          onClick={onClickSent ? () => onClickSent(message.message_id) : undefined}
        >
          <span className="text-sm whitespace-pre-wrap">{message.message}</span>
        </div>
        <time
          className="text-xs mt-1 block text-primary/60"
          dateTime={message.timestamp}
          title={message.timestamp}
        >
          {formatRelativeTime(message.timestamp)}
        </time>
        {isSending && (
          <span className="text-xs text-primary/50">Sending...</span>
        )}
        {hasSendError && (
          <div className="text-xs text-destructive">
            {message.error}
            <button
              className="text-destructive underline ml-1"
              onClick={(e) => { e.stopPropagation(); onRetry?.(message); }}
            >
              Retry
            </button>
          </div>
        )}
        {!isSending && message.requestId && (
          <button
            className="text-xs text-primary hover:text-primary/80 cursor-pointer inline-flex items-center gap-1 mt-1"
            onClick={(e) => { e.stopPropagation(); onShowJson?.(message.requestId!); }}
          >
            <Code2 size={12} /> JSON
          </button>
        )}
      </div>
    );
  }

  // Incoming (received) bubble
  return (
    <div className="mr-auto max-w-[70%]">
      <span className="text-xs text-muted-foreground mb-1 block">{message.user}</span>
      <div className="px-4 py-2 bg-secondary text-secondary-foreground rounded-2xl rounded-bl-sm">
        <span className="text-sm whitespace-pre-wrap">{message.message}</span>
      </div>
      <time
        className="text-xs mt-1 block text-muted-foreground"
        dateTime={message.timestamp}
        title={message.timestamp}
      >
        {formatRelativeTime(message.timestamp)}
      </time>
    </div>
  );
}
