// Placeholder - will be fully implemented in Task 2
import { Router } from 'express';
import type { MCPClientManager } from './mcp-client.js';
import type { SSEBridge } from './sse-bridge.js';

export function createApiRouter(_mcpClient: MCPClientManager, _sseBridge: SSEBridge): Router {
  return Router();
}
