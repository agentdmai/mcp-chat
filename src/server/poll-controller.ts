import type { MCPClientManager } from './mcp-client.js';
import type { SSEBridge } from './sse-bridge.js';
import type { MessageStore } from './message-store.js';
import type { StoredMessage } from './types.js';
import { parseToolResult } from './tool-parser.js';

interface RawMessage {
  message_id: string;
  channel: 'direct' | string;
  user: string;
  type: 'agent' | 'system';
  message: string;
}

/**
 * Serialized polling controller. Both manual refresh and auto-poll go through
 * this single gate. Uses a busy mutex to prevent concurrent read_messages calls,
 * and setTimeout chains (not setInterval) for sequential polling.
 */
export class PollController {
  private polling = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private busy = false; // mutex
  private interval = 5000;
  private backoffMs = 5000;
  private maxBackoff = 60000;

  constructor(
    private mcpClient: MCPClientManager,
    private sseBridge: SSEBridge,
    private messageStore: MessageStore,
  ) {}

  /**
   * Fetch messages from MCP server. Both manual refresh and auto-poll call this.
   * If a fetch is already in-flight (busy), this call is skipped.
   */
  async fetchMessages(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const result = await this.mcpClient.readMessages();
      const { data, error, isEmpty } = parseToolResult<RawMessage>(result);

      if (error) {
        this.backoffMs = Math.min(this.backoffMs * 2, this.maxBackoff);
        this.sseBridge.broadcast('poll-error', { error: error.error.message });
        return;
      }

      if (isEmpty || !data || data.length === 0) {
        this.backoffMs = this.interval; // Reset backoff on successful (empty) poll
        return;
      }

      // Convert raw messages to StoredMessage format
      const messages: StoredMessage[] = data.map(raw => ({
        message_id: raw.message_id,
        channel: raw.channel,
        user: raw.user,
        type: raw.type,
        message: raw.message,
        direction: 'received' as const,
        timestamp: new Date().toISOString(),
      }));

      const newMessages = this.messageStore.append(messages);
      if (newMessages.length > 0) {
        const conversationKeys = this.messageStore.getConversationKeys(newMessages);
        this.sseBridge.broadcast('new-messages', {
          messages: newMessages,
          conversationKeys,
        });
      }

      this.backoffMs = this.interval; // Reset backoff on success
    } catch (err) {
      this.backoffMs = Math.min(this.backoffMs * 2, this.maxBackoff);
      this.sseBridge.broadcast('poll-error', { error: (err as Error).message });
    } finally {
      this.busy = false;
    }
  }

  /**
   * Start auto-polling. If already polling, this is a no-op.
   */
  startAutoPolling(): void {
    if (this.polling) return;
    this.polling = true;
    this.scheduleNext();
    this.sseBridge.broadcast('poll-status', { active: true });
  }

  /**
   * Stop auto-polling.
   */
  stopAutoPolling(): void {
    this.polling = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.sseBridge.broadcast('poll-status', { active: false });
  }

  /**
   * Schedule the next poll using setTimeout chain.
   * Next poll starts ONLY after current one completes.
   */
  private scheduleNext(): void {
    if (!this.polling) return;
    this.timer = setTimeout(async () => {
      await this.fetchMessages();
      this.scheduleNext();
    }, this.backoffMs);
  }

  get isPolling(): boolean {
    return this.polling;
  }
}
