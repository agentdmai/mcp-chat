export function useApi() {
  async function connect(serverUrl: string, apiKey: string): Promise<{ ok: boolean; toolCount?: number; resourceCount?: number; error?: string }> {
    const res = await fetch('/api/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serverUrl, apiKey }),
    });
    return res.json();
  }

  async function disconnect(): Promise<void> {
    await fetch('/api/disconnect', { method: 'POST' });
  }

  return { connect, disconnect };
}
