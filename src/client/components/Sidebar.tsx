import { useEffect, useState } from 'react';
import { useMcp } from '../context/McpContext';
import { useApi } from '../hooks/useApi';
import ConfigPanel from './ConfigPanel';
import ChannelList from './ChannelList';
import AgentList from './AgentList';
import SkillsPanel from './SkillsPanel';
import ResourceBrowser from './ResourceBrowser';
import ThemeToggle from './ThemeToggle';

export default function Sidebar() {
  const { state, dispatch } = useMcp();
  const api = useApi();
  const [loading, setLoading] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== 'connected') return;

    let cancelled = false;
    setLoading(true);
    setChannelError(null);
    setAgentError(null);

    Promise.all([
      api.listChannels().then((result) => {
        if (cancelled) return;
        if (result.error) {
          setChannelError('Failed to load channels');
        } else {
          dispatch({ type: 'SET_CHANNELS', channels: result.channels });
        }
      }),
      api.listAgents().then((result) => {
        if (cancelled) return;
        if (result.error) {
          setAgentError('Failed to load agents');
        } else {
          dispatch({ type: 'SET_AGENTS', agents: result.agents });
        }
      }),
    ]).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, [state.status]);

  const handleSelect = (key: string) => {
    dispatch({ type: 'SET_ACTIVE_CONVERSATION', key });
  };

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="text-sm font-semibold text-foreground">MCP Chat</span>
        <ThemeToggle />
      </div>
      <ConfigPanel />
      {state.status === 'connected' && (
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <p className="px-4 py-2 text-xs text-muted-foreground animate-pulse">Loading...</p>
          ) : (
            <>
              {channelError ? (
                <p className="text-xs text-destructive px-4">{channelError}</p>
              ) : (
                <ChannelList channels={state.channels} activeKey={state.activeConversation} onSelect={handleSelect} />
              )}
              <div className="border-t border-border my-2" />
              {agentError ? (
                <p className="text-xs text-destructive px-4">{agentError}</p>
              ) : (
                <AgentList agents={state.agents} activeKey={state.activeConversation} onSelect={handleSelect} />
              )}
              <SkillsPanel />
              <ResourceBrowser />
            </>
          )}
        </div>
      )}
    </>
  );
}
