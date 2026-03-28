import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { MessageStatusResult } from '../types/index';

interface MessageStatusPopupProps {
  status: MessageStatusResult | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export default function MessageStatusPopup({ status, loading, error, onClose }: MessageStatusPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={popupRef}
      className="absolute right-0 top-full mt-1 bg-background border border-border rounded-lg shadow-lg p-4 z-50 w-72"
    >
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-foreground">Message Status</h3>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Close status popup"
        >
          <X size={14} />
        </button>
      </div>

      {loading && (
        <p className="text-sm text-muted-foreground animate-pulse">Loading status...</p>
      )}

      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      {status && !loading && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">
            Sent: {formatTimestamp(status.sent_at)}
          </p>
          <p className="text-xs text-muted-foreground">
            To: {status.recipient}
          </p>

          <div>
            <p className="text-xs font-medium text-secondary-foreground mt-2 mb-1">Read by</p>
            {status.read_by.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Not yet read</p>
            ) : (
              <ul className="space-y-0.5">
                {status.read_by.map((reader) => (
                  <li key={reader.alias} className="text-xs text-muted-foreground">
                    {reader.alias} read at {formatTimestamp(reader.read_at)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {status.moderation && (
            <p className="text-xs text-amber-600 mt-2">
              Moderated: {status.moderation.reason || 'No reason provided'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
