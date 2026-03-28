import type { Agent } from '../types/index';

interface AgentListProps {
  agents: Agent[];
  activeKey: string | null;
  onSelect: (key: string) => void;
}

export default function AgentList({ agents, activeKey, onSelect }: AgentListProps) {
  return (
    <div>
      <h3 className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">Agents</h3>
      {agents.length === 0 ? (
        <p className="px-4 py-2 text-xs text-slate-400 italic">No agents</p>
      ) : (
        agents.map((agent) => {
          const key = `dm:${agent.alias}`;
          const isActive = activeKey === key;
          return (
            <button
              key={agent.alias}
              onClick={() => onSelect(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-2 px-4 py-1.5 text-sm cursor-pointer hover:bg-slate-50 rounded-r-md w-full text-left ${
                isActive
                  ? 'bg-blue-50 text-blue-700 border-l-2 border-blue-600'
                  : 'text-slate-700'
              }`}
            >
              {agent.alias}
            </button>
          );
        })
      )}
    </div>
  );
}
