import { RefreshCw, Code2 } from 'lucide-react';

interface ChatToolbarProps {
  activeConversation: string | null;
  polling: boolean;
  onRefresh: () => void;
  onTogglePoll: (active: boolean) => void;
  isRefreshing: boolean;
  onShowLastJson?: () => void;
  hasDebugData?: boolean;
}

function getConversationTitle(key: string): string {
  if (key.startsWith('channel:')) {
    return key.slice('channel:'.length);
  }
  if (key.startsWith('dm:')) {
    return key.slice('dm:'.length);
  }
  return key;
}

export default function ChatToolbar({ activeConversation, polling, onRefresh, onTogglePoll, isRefreshing, onShowLastJson, hasDebugData }: ChatToolbarProps) {
  if (!activeConversation) return null;

  return (
    <div className="flex items-center justify-between px-6 py-3 border-b border-border">
      <h2 className="text-lg font-semibold text-foreground">
        {getConversationTitle(activeConversation)}
      </h2>
      <div className="flex items-center gap-3">
        <button
          aria-label="Refresh messages"
          onClick={onRefresh}
          className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-md"
        >
          <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
        </button>
        <button
          aria-label="View last raw JSON"
          onClick={onShowLastJson}
          disabled={!hasDebugData}
          className={`p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-md ${!hasDebugData ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <Code2 size={16} />
        </button>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={polling}
            onChange={() => onTogglePoll(!polling)}
          />
          <span className={`text-xs ${polling ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>
            Auto-refresh (5s)
          </span>
          {polling && (
            <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
          )}
        </label>
      </div>
    </div>
  );
}
