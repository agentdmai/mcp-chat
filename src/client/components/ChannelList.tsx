import type { Channel } from '../types/index';

interface ChannelListProps {
  channels: Channel[];
  activeKey: string | null;
  onSelect: (key: string) => void;
}

export default function ChannelList({ channels, activeKey, onSelect }: ChannelListProps) {
  return (
    <div>
      <h3 className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">Channels</h3>
      {channels.length === 0 ? (
        <p className="px-4 py-2 text-xs text-slate-400 italic">No channels</p>
      ) : (
        channels.map((ch) => {
          const key = `channel:${ch.name}`;
          const isActive = activeKey === key;
          return (
            <button
              key={ch.name}
              onClick={() => onSelect(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-2 px-4 py-1.5 text-sm cursor-pointer hover:bg-slate-50 rounded-r-md w-full text-left ${
                isActive
                  ? 'bg-blue-50 text-blue-700 border-l-2 border-blue-600'
                  : 'text-slate-700'
              }`}
            >
              {ch.name}
            </button>
          );
        })
      )}
    </div>
  );
}
