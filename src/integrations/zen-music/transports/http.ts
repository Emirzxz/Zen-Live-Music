import type { ZenMusicBridge, ZenMusicTrack, RequestedBy, EnqueueResult, BridgeSnapshot } from '../bridge.js';
import { logger } from '../../../config/logger.js';
import { getEnv } from '../../../config/env.js';

/**
 * Transport HTTP yang mengirim request ke endpoint bridge di sisi Zen-Music.
 *
 * PERINGATAN: Endpoint ini BELUM ada di repository Zen-Music. Transport ini
 * hanya aktif jika ZEN_MUSIC_BRIDGE_TRANSPORT=http dan ZEN_MUSIC_BRIDGE_URL
 * diisi, dan memerlukan implementasi endpoint yang sebanding di Zen-Music
 * (dengan persetujuan terlebih dahulu). Lihat docs/BRIDGE_DESIGN.md.
 *
 * Kontrak dokumen (disepakasi untuk implementasi di Zen-Music):
 *   POST {ZEN_MUSIC_BRIDGE_URL}/queue
 *     Header: Authorization: Bearer {ZEN_MUSIC_BRIDGE_TOKEN}
 *     Body:   { action:'enqueue', track:{id,title,artist,artwork,durationSec},
 *               requestedBy:{displayName,channelId}, source:'youtube-live', requestId: uuid }
 *     Res:    { accepted: true, position: number, detail: any }
 *
 *   POST {ZEN_MUSIC_BRIDGE_URL}/queue/skip
 *   GET  {ZEN_MUSIC_BRIDGE_URL}/queue/snapshot
 */
export class HttpZenMusicBridge implements ZenMusicBridge {
  readonly name = 'http';
  private base: string;
  private token?: string;

  constructor(baseUrl?: string, token?: string) {
    const env = getEnv();
    this.base = (baseUrl || env.ZEN_MUSIC_BRIDGE_URL || '').replace(/\/$/, '');
    this.token = token || env.ZEN_MUSIC_BRIDGE_TOKEN;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.token) h['Authorization'] = `Bearer ${this.token}`;
    return h;
  }

  private async request(path: string, init: RequestInit): Promise<unknown> {
    const url = `${this.base}${path}`;
    const res = await fetch(url, { ...init, headers: { ...this.headers(), ...(init.headers || {}) }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Zen-Music bridge ${path} ${res.status}: ${body.slice(0, 300)}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  async health(): Promise<{ ok: boolean; detail?: string }> {
    try {
      if (!this.base) throw new Error('ZEN_MUSIC_BRIDGE_URL tidak diisi');
      await this.request('/queue/snapshot', { method: 'GET' });
      return { ok: true, detail: `HTTP bridge di ${this.base}` };
    } catch (err) {
      return { ok: false, detail: err instanceof Error ? err.message : String(err) };
    }
  }

  async enqueue(track: ZenMusicTrack, requestedBy: RequestedBy): Promise<EnqueueResult> {
    if (!this.base) throw new Error('ZEN_MUSIC_BRIDGE_URL tidak diisi');
    const body = {
      action: 'enqueue',
      track,
      requestedBy,
      source: 'youtube-live',
      requestId: (globalThis as any).crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2),
    };
    const data = await this.request('/queue', { method: 'POST', body: JSON.stringify(body) });
    const d = data as Record<string, unknown> | null;
    return {
      accepted: d?.accepted === true,
      position: typeof d?.position === 'number' ? d.position : undefined,
      reason: typeof d?.reason === 'string' ? d.reason : undefined,
      detail: d,
    };
  }

  async skip(_requestedBy?: RequestedBy, reason?: string): Promise<{ ok: boolean; detail?: string }> {
    if (!this.base) throw new Error('ZEN_MUSIC_BRIDGE_URL tidak diisi');
    await this.request('/queue/skip', { method: 'POST', body: JSON.stringify({ reason }) });
    return { ok: true, detail: 'http' };
  }

  async replaceQueue(_tracks: ZenMusicTrack[]): Promise<{ ok: boolean }> {
    if (!this.base) throw new Error('ZEN_MUSIC_BRIDGE_URL tidak diisi');
    await this.request('/queue', { method: 'PUT', body: JSON.stringify({ tracks: _tracks }) });
    return { ok: true };
  }

  async getSnapshot(): Promise<BridgeSnapshot> {
    if (!this.base) return { active: false, status: 'unknown', queue: [], queueIndex: 0 };
    const data = await this.request('/queue/snapshot', { method: 'GET' });
    const d = data as Record<string, unknown> | null;
    return {
      active: d?.active === true,
      status: (typeof d?.status === 'string' ? d.status : 'unknown') as BridgeSnapshot['status'],
      queue: Array.isArray(d?.queue) ? (d.queue as ZenMusicTrack[]) : [],
      queueIndex: typeof d?.queueIndex === 'number' ? d.queueIndex : 0,
    };
  }
}
