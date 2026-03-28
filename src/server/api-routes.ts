import { Router } from 'express';
import type { MCPClientManager } from './mcp-client.js';
import type { SSEBridge } from './sse-bridge.js';

export function createApiRouter(mcpClient: MCPClientManager, sseBridge: SSEBridge): Router {
  const router = Router();

  // Health check
  router.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Connect to MCP server
  router.post('/api/connect', async (req, res) => {
    try {
      const { serverUrl, apiKey } = req.body as { serverUrl: string; apiKey: string };
      if (!serverUrl) {
        res.status(400).json({ error: 'serverUrl is required' });
        return;
      }
      if (!apiKey) {
        res.status(400).json({ error: 'apiKey is required' });
        return;
      }

      const { tools, resources } = await mcpClient.connect(serverUrl, apiKey);
      sseBridge.broadcast('connection-status', {
        status: 'connected',
        toolCount: tools.length,
        resourceCount: resources.length,
      });
      res.json({ ok: true, toolCount: tools.length, resourceCount: resources.length });
    } catch (err) {
      sseBridge.broadcast('connection-status', {
        status: 'error',
        error: (err as Error).message,
      });
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Disconnect from MCP server
  router.post('/api/disconnect', async (_req, res) => {
    try {
      await mcpClient.disconnect();
      sseBridge.broadcast('connection-status', { status: 'disconnected' });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // SSE endpoint for browser clients
  router.get('/api/events', (req, res) => {
    sseBridge.addClient(res);
  });

  return router;
}
