import type { Channel, Agent, Message, MessageStatusResult, Skill, ResourceContent, RequestLogEntry } from '../types/index';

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

  async function listChannels(): Promise<{ channels: Channel[]; error?: string }> {
    const res = await fetch('/api/channels');
    return res.json();
  }

  async function listAgents(): Promise<{ agents: Agent[]; error?: string }> {
    const res = await fetch('/api/agents');
    return res.json();
  }

  async function sendMessage(to: string, message: string): Promise<{ ok: boolean; message_id?: string; timestamp?: string; requestId?: string; error?: string }> {
    const res = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, message }),
    });
    return res.json();
  }

  async function refreshMessages(): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch('/api/messages/refresh', { method: 'POST' });
    return res.json();
  }

  async function startPoll(): Promise<void> {
    await fetch('/api/poll/start', { method: 'POST' });
  }

  async function stopPoll(): Promise<void> {
    await fetch('/api/poll/stop', { method: 'POST' });
  }

  async function messageStatus(messageId: string): Promise<MessageStatusResult & { error?: string }> {
    const res = await fetch('/api/message-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message_id: messageId }),
    });
    return res.json();
  }

  async function getConversation(key: string): Promise<{ messages: Message[] }> {
    const res = await fetch(`/api/conversations/${encodeURIComponent(key)}`);
    return res.json();
  }

  // Phase 3: Skills, resources, debug API methods

  async function listSkills(): Promise<{ skills: Skill[]; error?: string }> {
    const res = await fetch('/api/skills');
    return res.json();
  }

  async function setSkills(skills: Array<{ name: string; description: string }>): Promise<{ assigned?: string[]; created?: string[]; error?: string }> {
    const res = await fetch('/api/skills/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skills }),
    });
    return res.json();
  }

  async function readResource(uri: string): Promise<{ contents: ResourceContent[]; error?: string }> {
    const res = await fetch(`/api/resources/${encodeURIComponent(uri)}`);
    return res.json();
  }

  async function getDebugLogs(): Promise<{ entries: RequestLogEntry[] }> {
    const res = await fetch('/api/debug/logs');
    return res.json();
  }

  async function getDebugLogById(id: string): Promise<{ entry: RequestLogEntry | null }> {
    const res = await fetch(`/api/debug/logs/${id}`);
    return res.json();
  }

  async function getLastDebugLog(): Promise<{ entry: RequestLogEntry | null }> {
    const res = await fetch('/api/debug/logs/last');
    return res.json();
  }

  async function getPushStatus(): Promise<{ active: boolean }> {
    const res = await fetch('/api/push-status');
    return res.json();
  }

  return {
    connect, disconnect, listChannels, listAgents, sendMessage, refreshMessages,
    startPoll, stopPoll, messageStatus, getConversation,
    listSkills, setSkills, readResource, getDebugLogs, getDebugLogById, getLastDebugLog, getPushStatus,
  };
}
