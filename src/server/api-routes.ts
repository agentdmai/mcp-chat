import { Router } from 'express';
import type { MCPClientManager } from './mcp-client.js';
import type { SSEBridge } from './sse-bridge.js';
import type { PollController } from './poll-controller.js';
import type { MessageStore } from './message-store.js';
import type { Channel, Agent, StoredMessage, MessageStatusResult, Skill, SetSkillsResponse } from './types.js';
import { parseToolResult, parseSingleResult } from './tool-parser.js';

interface ApiRouterOptions {
  mcpClient: MCPClientManager;
  sseBridge: SSEBridge;
  pollController: PollController;
  messageStore: MessageStore;
}

export function createApiRouter({ mcpClient, sseBridge, pollController, messageStore }: ApiRouterOptions): Router {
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
      pollController.stopAutoPolling();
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

  // --- Phase 2: Chat + Navigation routes ---

  // Send a message to an agent or channel
  router.post('/api/send', async (req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const { to, message } = req.body as { to: string; message: string };
      if (!to || !message) {
        res.status(400).json({ error: 'to and message are required' });
        return;
      }

      const result = await mcpClient.sendMessage(to, message);
      const { data, error } = parseSingleResult<{ message_id: string; timestamp: string }>(result);

      if (error) {
        res.status(400).json({ error: error.error.message });
        return;
      }

      if (data) {
        // Store as sent message optimistically
        const sentMsg: StoredMessage = {
          message_id: data.message_id,
          channel: to.startsWith('#') ? to : 'direct',
          user: to, // For sent DMs, user field holds recipient for conversation key
          type: 'agent',
          message,
          direction: 'sent',
          status: 'sent',
          timestamp: data.timestamp || new Date().toISOString(),
        };
        messageStore.addSentMessage(sentMsg, to);
      }

      res.json({ ok: true, message_id: data?.message_id, timestamp: data?.timestamp, requestId: mcpClient.lastLogId });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Refresh messages (manual trigger)
  router.post('/api/messages/refresh', async (_req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      await pollController.fetchMessages();
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // List channels
  router.get('/api/channels', async (_req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const result = await mcpClient.listChannels();
      const { data, error, isEmpty } = parseToolResult<Channel>(result);

      if (error) {
        res.status(400).json({ error: error.error.message });
        return;
      }

      res.json({ channels: isEmpty ? [] : (data || []) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // List agents
  router.get('/api/agents', async (_req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const result = await mcpClient.listAgents();
      const { data, error, isEmpty } = parseToolResult<Agent>(result);

      if (error) {
        res.status(400).json({ error: error.error.message });
        return;
      }

      res.json({ agents: isEmpty ? [] : (data || []) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Check message delivery/read status
  router.post('/api/message-status', async (req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const { message_id } = req.body as { message_id: string };
      if (!message_id) {
        res.status(400).json({ error: 'message_id is required' });
        return;
      }

      const result = await mcpClient.messageStatus(message_id);
      const { data, error } = parseSingleResult<MessageStatusResult>(result);

      if (error) {
        res.status(400).json({ error: error.error.message });
        return;
      }

      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Start auto-polling
  router.post('/api/poll/start', (_req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    pollController.startAutoPolling();
    res.json({ ok: true });
  });

  // Stop auto-polling
  router.post('/api/poll/stop', (_req, res) => {
    pollController.stopAutoPolling();
    res.json({ ok: true });
  });

  // Get conversation messages by key
  router.get('/api/conversations/:key', (req, res) => {
    const key = decodeURIComponent(req.params.key);
    res.json({ messages: messageStore.getConversation(key) });
  });

  // --- Phase 3: Debug & Agent Management routes ---

  // List skills
  router.get('/api/skills', async (_req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const result = await mcpClient.listSkills();
      const { data, error, isEmpty } = parseToolResult<Skill>(result);

      if (error) {
        res.status(400).json({ error: error.error.message });
        return;
      }

      res.json({ skills: isEmpty ? [] : (data || []) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Set skills
  router.post('/api/skills/set', async (req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const { skills } = req.body as { skills: Array<{ name: string; description: string }> };
      if (!skills || !Array.isArray(skills)) {
        res.status(400).json({ error: 'skills array is required' });
        return;
      }

      const result = await mcpClient.setSkills(skills);
      const { data, error } = parseSingleResult<SetSkillsResponse>(result);

      if (error) {
        res.status(400).json({ error: error.error.message });
        return;
      }

      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Read a resource by URI
  router.get('/api/resources/:uri', async (req, res) => {
    if (!mcpClient.isConnected) {
      res.status(400).json({ error: 'Not connected' });
      return;
    }
    try {
      const uri = decodeURIComponent(req.params.uri);
      const result = await mcpClient.readResource(uri) as { contents: unknown };
      res.json({ contents: result.contents });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Debug logs - get all entries
  router.get('/api/debug/logs', (_req, res) => {
    res.json({ entries: mcpClient.logger.getAll() });
  });

  // Debug logs - get last entry
  router.get('/api/debug/logs/last', (_req, res) => {
    res.json({ entry: mcpClient.logger.getLast() || null });
  });

  // Debug logs - get entry by ID
  router.get('/api/debug/logs/:id', (req, res) => {
    res.json({ entry: mcpClient.logger.getById(req.params.id) || null });
  });

  // Push notification status
  router.get('/api/push-status', (_req, res) => {
    res.json({ active: mcpClient.hasPushNotification });
  });

  return router;
}
