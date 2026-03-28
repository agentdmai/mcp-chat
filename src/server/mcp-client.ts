import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { randomUUID } from 'crypto';
import { RequestLogger } from './request-logger.js';
import type { RequestLogEntry } from './types.js';

export interface Tool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface Resource {
  uri: string;
  name?: string;
  description?: string;
  mimeType?: string;
}

export class MCPClientManager {
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;
  private requestLogger = new RequestLogger();
  private lastRequestId: string | null = null;
  private pushDetected = false;

  get isConnected(): boolean {
    return this.client !== null;
  }

  get logger(): RequestLogger {
    return this.requestLogger;
  }

  get lastLogId(): string | null {
    return this.lastRequestId;
  }

  get hasPushNotification(): boolean {
    return this.pushDetected;
  }

  async connect(serverUrl: string, apiKey: string): Promise<{ tools: Tool[]; resources: Resource[] }> {
    // Allow reconnect with different credentials
    await this.disconnect();

    this.transport = new StreamableHTTPClientTransport(
      new URL(serverUrl),
      {
        requestInit: {
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
        },
      }
    );

    this.client = new Client({ name: 'mcp-chat', version: '1.0.0' });
    await this.client.connect(this.transport);

    const [toolsResult, resourcesResult] = await Promise.all([
      this.client.listTools(),
      this.client.listResources(),
    ]);

    const tools = toolsResult.tools as Tool[];
    const resources = resourcesResult.resources as Resource[];

    return { tools, resources };
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.close();
      } catch {
        // Ignore close errors
      }
      this.client = null;
      this.transport = null;
      this.pushDetected = false;
    }
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    if (!this.client) throw new Error('Not connected');

    const id = randomUUID();
    const start = Date.now();
    const response = await this.client.callTool({ name, arguments: args });
    const durationMs = Date.now() - start;

    const entry: RequestLogEntry = {
      id,
      timestamp: new Date().toISOString(),
      tool: name,
      request: { name, arguments: args },
      response,
      durationMs,
    };
    this.requestLogger.add(entry);
    this.lastRequestId = id;

    // Detect push_notification in response
    if (JSON.stringify(response).includes('"push_notification"')) {
      this.pushDetected = true;
    }

    return response;
  }

  async readResource(uri: string): Promise<unknown> {
    if (!this.client) throw new Error('Not connected');
    return this.client.readResource({ uri });
  }

  // Phase 2: Convenience methods for AgentDM MCP tools

  async sendMessage(to: string, message: string): Promise<unknown> {
    return this.callTool('send_message', { to, message });
  }

  async readMessages(): Promise<unknown> {
    return this.callTool('read_messages');
  }

  async listChannels(): Promise<unknown> {
    return this.callTool('list_channels');
  }

  async listAgents(search?: string): Promise<unknown> {
    return this.callTool('list_agents', search ? { search } : {});
  }

  async messageStatus(messageId: string): Promise<unknown> {
    return this.callTool('message_status', { message_id: messageId });
  }

  // Phase 3: Skills convenience methods

  async listSkills(): Promise<unknown> {
    return this.callTool('list_skills');
  }

  async setSkills(skills: Array<{ name: string; description: string }>): Promise<unknown> {
    return this.callTool('set_skills', { skills });
  }
}
