import type { MusicTrack } from './client.js';
import { ZenMusicApiClient } from './client.js';
import { logger } from '../config/logger.js';

export interface MusicSearchResult {
  tracks: MusicTrack[];
  error?: string;
}

export class MusicSearch {
  private client: ZenMusicApiClient;

  constructor(client?: ZenMusicApiClient) {
    this.client = client || new ZenMusicApiClient();
  }

  async search(query: string): Promise<MusicSearchResult> {
    if (!query || !query.trim()) {
      return { tracks: [], error: 'Query pencarian kosong' };
    }
    try {
      const tracks = await this.client.search(query.trim());
      logger.info({ query, count: tracks.length }, 'Hasil pencarian musik');
      return { tracks };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error({ err: message, query }, 'Gagal mencari musik');
      return { tracks: [], error: message };
    }
  }

  async health() {
    return this.client.health();
  }
}
