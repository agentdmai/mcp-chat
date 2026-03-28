import { useState } from 'react';
import { useMcp } from '../context/McpContext';
import { useApi } from '../hooks/useApi';
import ConnectionStatus from './ConnectionStatus';
import AuthTokenInput from './AuthTokenInput';
import StatusBar from './StatusBar';

export default function ConfigPanel() {
  const { state, dispatch } = useMcp();
  const api = useApi();
  const [serverUrl, setServerUrl] = useState('http://localhost:3001/mcp/v1/grid');
  const [apiKey, setApiKey] = useState('');
  const [agentAlias, setAgentAlias] = useState('');

  const isConnected = state.status === 'connected';
  const isConnecting = state.status === 'connecting';

  const handleConnect = async () => {
    dispatch({ type: 'CONNECTING', url: serverUrl });
    try {
      const result = await api.connect(serverUrl, apiKey);
      if (result.ok && result.toolCount !== undefined && result.resourceCount !== undefined) {
        dispatch({ type: 'CONNECTED', toolCount: result.toolCount, resourceCount: result.resourceCount });
        dispatch({ type: 'SET_AGENT_ALIAS', alias: agentAlias.startsWith('@') ? agentAlias : `@${agentAlias}` });
      } else {
        dispatch({ type: 'ERROR', error: result.error || 'Connection failed' });
      }
    } catch (err) {
      dispatch({ type: 'ERROR', error: (err as Error).message });
    }
  };

  const handleDisconnect = async () => {
    await api.disconnect();
    dispatch({ type: 'DISCONNECTED' });
  };

  return (
    <div className="p-6 flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-foreground">Connection</h2>
        <ConnectionStatus status={state.status} />
      </div>

      <div className="space-y-3">
        <input
          type="text"
          value={serverUrl}
          onChange={(e) => setServerUrl(e.target.value)}
          readOnly={isConnected}
          placeholder="Server URL"
          className={`w-full px-3 py-2 text-sm border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring bg-background text-foreground ${
            isConnected ? 'bg-secondary text-muted-foreground cursor-not-allowed' : ''
          }`}
        />

        <AuthTokenInput
          value={apiKey}
          onChange={setApiKey}
          disabled={isConnected}
        />

        <input
          type="text"
          value={agentAlias}
          onChange={(e) => setAgentAlias(e.target.value)}
          readOnly={isConnected}
          placeholder="Agent alias"
          className={`w-full px-3 py-2 text-sm border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring bg-background text-foreground ${
            isConnected ? 'bg-secondary text-muted-foreground cursor-not-allowed' : ''
          }`}
        />

        {state.error && (
          <p className="text-sm text-destructive">
            {state.error}
          </p>
        )}

        {isConnected ? (
          <button
            onClick={handleDisconnect}
            className="w-full px-4 py-2 text-sm font-medium text-primary-foreground bg-destructive rounded-md hover:bg-destructive/90 focus:outline-none focus:ring-2 focus:ring-ring"
          >
            Disconnect
          </button>
        ) : (
          <button
            onClick={handleConnect}
            disabled={isConnecting || !serverUrl.trim()}
            className="w-full px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isConnecting ? 'Connecting...' : 'Connect'}
          </button>
        )}
      </div>

      <StatusBar toolCount={state.toolCount} resourceCount={state.resourceCount} pushStatus={state.pushStatus} />
    </div>
  );
}
