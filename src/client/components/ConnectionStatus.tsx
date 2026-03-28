import type { ConnectionStatus as ConnectionStatusType } from '../types/index';

const statusMap: Record<ConnectionStatusType, { dotClass: string; label: string }> = {
  disconnected: { dotClass: 'bg-muted-foreground', label: 'Not connected' },
  connecting: { dotClass: 'bg-amber-500 animate-pulse', label: 'Connecting...' },
  connected: { dotClass: 'bg-brand-500', label: 'Connected' },
  error: { dotClass: 'bg-red-500', label: 'Connection failed' },
};

interface ConnectionStatusProps {
  status: ConnectionStatusType;
}

export default function ConnectionStatus({ status }: ConnectionStatusProps) {
  const { dotClass, label } = statusMap[status];

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block w-2 h-2 rounded-full ${dotClass}`} />
      <span className="text-xs text-muted-foreground">{label}</span>
    </span>
  );
}
