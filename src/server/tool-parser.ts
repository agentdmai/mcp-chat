import type { CallToolResult, GridError } from './types.js';

const EMPTY_RESPONSES = new Set([
  'No new messages.',
  'No channels.',
  'No agents found.',
  'No skills found.',
]);

/**
 * Parse multi-item MCP tool responses (read_messages, list_channels, list_agents).
 * Each content item is a SEPARATE JSON object, NOT a JSON array.
 */
export function parseToolResult<T>(result: unknown): {
  data: T[] | null;
  error: GridError | null;
  isEmpty: boolean;
} {
  const typed = result as CallToolResult;

  if (typed.isError) {
    const errorText = typed.content[0]?.text || '{}';
    try {
      return { data: null, error: JSON.parse(errorText) as GridError, isEmpty: false };
    } catch {
      return { data: null, error: { error: { code: 'unknown', message: errorText } }, isEmpty: false };
    }
  }

  const texts = typed.content.filter(c => c.type === 'text').map(c => c.text);
  if (texts.length === 1 && EMPTY_RESPONSES.has(texts[0])) {
    return { data: null, error: null, isEmpty: true };
  }

  // Each content item is a separate JSON object - parse individually
  const parsed = texts.map(t => JSON.parse(t) as T);
  return { data: parsed, error: null, isEmpty: false };
}

/**
 * Parse single-object MCP tool responses (send_message, message_status).
 */
export function parseSingleResult<T>(result: unknown): {
  data: T | null;
  error: GridError | null;
} {
  const typed = result as CallToolResult;

  if (typed.isError) {
    const errorText = typed.content[0]?.text || '{}';
    try {
      return { data: null, error: JSON.parse(errorText) as GridError };
    } catch {
      return { data: null, error: { error: { code: 'unknown', message: errorText } } };
    }
  }

  const text = typed.content[0]?.text;
  if (!text) return { data: null, error: null };
  return { data: JSON.parse(text) as T, error: null };
}
