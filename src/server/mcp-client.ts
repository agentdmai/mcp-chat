import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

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

  get isConnected(): boolean {
    return this.client !== null;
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
    }
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    if (!this.client) throw new Error('Not connected');
    return this.client.callTool({ name, arguments: args });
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
}
