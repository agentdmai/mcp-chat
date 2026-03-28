import type { StoredMessage } from './types.js';

export { StoredMessage } from './types.js';

export class MessageStore {
  private messages = new Map<string, StoredMessage>(); // keyed by message_id
  private conversations = new Map<string, string[]>(); // conversationKey -> message_id[]

  /**
   * Append messages to store. Deduplicates by message_id.
   * Returns only truly new messages (not previously seen).
   */
  append(messages: StoredMessage[]): StoredMessage[] {
    const newMessages: StoredMessage[] = [];
    for (const msg of messages) {
      if (!this.messages.has(msg.message_id)) {
        this.messages.set(msg.message_id, msg);
        const key = this.conversationKey(msg);
        const conv = this.conversations.get(key) || [];
        conv.push(msg.message_id);
        this.conversations.set(key, conv);
        newMessages.push(msg);
      }
    }
    return newMessages;
  }

  /**
   * Compute conversation key for a message.
   * DMs: "dm:@other-party" (received = sender alias, sent = recipient alias)
   * Channels: "channel:#channel-name"
   */
  conversationKey(msg: StoredMessage): string {
    if (msg.channel === 'direct') {
      // For DMs, key by the other party's alias
      // Received messages: user is the sender (the other party)
      // Sent messages: user is our alias, but we set sentTo in addSentMessage
      return `dm:${msg.user}`;
    }
    return `channel:${msg.channel}`;
  }

  /**
   * Get all messages in a conversation by key.
   */
  getConversation(key: string): StoredMessage[] {
    const ids = this.conversations.get(key) || [];
    return ids.map(id => this.messages.get(id)!).filter(Boolean);
  }

  /**
   * Get all conversation keys.
   */
  getAllConversationKeys(): string[] {
    return Array.from(this.conversations.keys());
  }

  /**
   * Get unique conversation keys for a batch of messages.
   */
  getConversationKeys(messages: StoredMessage[]): string[] {
    const keys = new Set<string>();
    for (const msg of messages) {
      keys.add(this.conversationKey(msg));
    }
    return Array.from(keys);
  }

  /**
   * Add a sent message (optimistic). Stores with direction='sent'.
   * For DMs, the conversation key uses the recipient (target) alias.
   */
  addSentMessage(msg: Omit<StoredMessage, 'direction'> & { direction?: 'sent' }, target?: string): StoredMessage {
    const stored: StoredMessage = {
      ...msg,
      direction: 'sent',
    };

    this.messages.set(stored.message_id, stored);

    // For sent DMs, use the target (recipient) as conversation key
    let key: string;
    if (stored.channel === 'direct' && target) {
      key = `dm:${target}`;
    } else {
      key = this.conversationKey(stored);
    }

    const conv = this.conversations.get(key) || [];
    conv.push(stored.message_id);
    this.conversations.set(key, conv);

    return stored;
  }
}
