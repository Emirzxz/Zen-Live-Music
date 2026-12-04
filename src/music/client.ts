import { logger } from '../config/logger.js';
import { getEnv } from '../config/env.js';

export interface MusicTrack {
  id: string;            // YouTube video ID
  title: string;
  artist: string;
  artwork: string;
  thumbnail: string;
  durationSec: number;
  source: 'search' | 'ytsearch';
}

interface RawSearchItem {
  id?: string;
  videoId?: string;
  title?: string;
  artist?: string;
  author?: string;
  sub?: string;
  dur?: string | number;
  duration?: string | number;
  thumb?: string;
  thumbnail?: string;
  views?: string;
}

function parseDuration(value: unknown): number {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return Math.max(0, value);
  const s = String(value).trim();
  if (!s) return 0;
  const parts = s.split(':').reverse();
  let seconds = 0;
  let multiplier = 1;
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isNaN(n)) seconds += n * multiplier;
    multiplier *= 60;
  }
  return Math.max(0, seconds);
}

function normalizeItem(raw: RawSearchItem, source: MusicTrack['source']): MusicTrack | null {
  const id = (raw.id || raw.videoId || '').toString().trim();
  const title = (raw.title || '').toString().trim();
  if (!id || !title) return null;
  const artist =
    (raw.artist || raw.author || raw.sub || 'YouTube Music').toString().trim() || 'YouTube Music';
  const thumbnail =
    (raw.thumbnail || raw.thumb || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`).toString().trim();

  return {
    id,
    title,
    artist,
    artwork: thumbnail,
    thumbnail,
    durationSec: parseDuration(raw.dur ?? raw.duration),
    source,
  };
}

export class ZenMusicApiClient {
  private base: string;

  constructor(baseUrl?: string) {
    this.base = (baseUrl || getEnv().ZEN_MUSIC_API_BASE).replace(/\/$/, '');
  }

  private async get(path: string, params: Record<string, string>): Promise<unknown> {
    const qs = new URLSearchParams(params).toString();
    const url = `${this.base}${path}?${qs}`;
    logger.debug({ url }, 'Zen-Music API request');
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      throw new Error(`Zen-Music API ${path} ${res.status}`);
    }
    return (await res.json()) as unknown;
  }

  private extractResult(data: unknown): RawSearchItem[] {
    if (!data || typeof data !== 'object') return [];
    const obj = data as Record<string, unknown>;
    if (obj.status === false) return [];
    const result = obj.result;
    if (Array.isArray(result)) return result as RawSearchItem[];
    if (result && typeof result === 'object') {
      const r = result as Record<string, unknown>;
      if (Array.isArray(r.songs)) return r.songs as RawSearchItem[];
      if (Array.isArray(r.items)) return r.items as RawSearchItem[];
      if (Array.isArray(r.data)) return r.data as RawSearchItem[];
    }
    return [];
  }

  async search(query: string): Promise<MusicTrack[]> {
    if (!query.trim()) return [];
    const env = getEnv();
    let lastErr: unknown = null;

    try {
      const data = await this.get('/api/musicmu/search', { q: query });
      const tracks = this.extractResult(data)
        .map((r) => normalizeItem(r, 'search'))
        .filter((t): t is MusicTrack => t !== null);
      if (tracks.length > 0) return tracks;
    } catch (err) {
      lastErr = err;
      logger.warn({ err: (err as Error).message, query }, 'Pencarian standar gagal, coba ytsearch');
    }

    try {
      const data = await this.get('/api/musicmu/ytsearch', { q: query });
      const tracks = this.extractResult(data)
        .map((r) => normalizeItem(r, 'ytsearch'))
        .filter((t): t is MusicTrack => t !== null);
      if (tracks.length > 0) return tracks;
    } catch (err) {
      lastErr = err;
      logger.warn({ err: (err as Error).message, query }, 'Pencarian YouTube gagal');
    }

    if (lastErr) throw lastErr;
    return [];
  }

  async health(): Promise<{ ok: boolean; detail?: string }> {
    try {
      await this.get('/api/musicmu/health', {});
      return { ok: true };
    } catch (err) {
      return { ok: false, detail: (err as Error).message };
    }
  }
}
