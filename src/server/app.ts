import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import express from 'express';
import { MCPClientManager } from './mcp-client.js';
import { SSEBridge } from './sse-bridge.js';
import { MessageStore } from './message-store.js';
import { PollController } from './poll-controller.js';
import { createApiRouter } from './api-routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(opts: { port: number; name: string }) {
  const sseBridge = new SSEBridge();
  const mcpClient = new MCPClientManager();
  const messageStore = new MessageStore();
  const pollController = new PollController(mcpClient, sseBridge, messageStore);

  const app = express();

  // JSON body parsing for all routes
  app.use(express.json());

  // API routes
  app.use(createApiRouter({ mcpClient, sseBridge, pollController, messageStore }));

  // Static file serving + SPA fallback (production only)
  const clientDistPath = path.join(__dirname, '../../dist/client');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('{*path}', (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  return app;
}
