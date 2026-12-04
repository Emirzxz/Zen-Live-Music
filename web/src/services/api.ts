const BASE = import.meta.env.VITE_API_BASE || '/api';

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${path} ${res.status}: ${body.slice(0, 300)}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export interface StatusPayload {
  listener: {
    status: string;
    mode: string;
    videoId: string | null;
    liveChatId: string | null;
    messagesSeen: number;
    lastError: string | null;
    connectedAt: string | null;
  };
  queue: { total: number; queued: number; playing: number; skipped: number; completed: number; uniqueUsers: number };
  bridge: { ok: boolean; detail?: string };
  musicApi: { ok: boolean; detail?: string };
  prefix: string;
  transport: string;
}

export interface QueueEntry {
  id: string;
  track: { id: string; title: string; artist: string; artwork: string; durationSec: number };
  requestedBy: { displayName: string; channelId: string };
  requestedAt: string;
  status: 'queued' | 'playing' | 'skipped' | 'completed';
  position: number;
}

export interface LogEntry {
  level: string;
  time: string;
  msg: string;
  [key: string]: unknown;
}

export const api = {
  getStatus: () => request('/dashboard/status') as Promise<StatusPayload>,
  getQueue: () => request('/dashboard/queue') as Promise<{ count: number; entries: QueueEntry[] }>,
  getHistory: () => request('/dashboard/history') as Promise<{ count: number; entries: QueueEntry[] }>,
  getLogs: (limit = 100) =>
    request(`/dashboard/logs?limit=${limit}`) as Promise<{ count: number; entries: LogEntry[] }>,
  pauseListener: () => request('/dashboard/listener/pause', { method: 'POST' }),
  resumeListener: () => request('/dashboard/listener/resume', { method: 'POST' }),
  runCommand: (message: string) =>
    request('/dashboard/command', { method: 'POST', body: JSON.stringify({ message }) }) as Promise<{
      ok: boolean;
      reply?: string;
    }>,
};
