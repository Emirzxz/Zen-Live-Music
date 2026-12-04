import type { ZenMusicBridge, ZenMusicTrack, RequestedBy, EnqueueResult, BridgeSnapshot } from '../bridge.js';
import { logger } from '../../../config/logger.js';

/**
 * Transport dummy (default). Menerima request dan mencatatnya, TIDAK mengubah
 * pemutar Zen-Music. Digunakan untuk pengembangan dan uji coba agar alur
 * lengkap (chat → pencarian → antrean → bridge) dapat diuji tanpa mengubah
 * repository Zen-Music atau mengekspos endpoint publik.
 */
export class MockZenMusicBridge implements ZenMusicBridge {
  readonly name = 'mock';
  private enqueued: Array<{ track: ZenMusicTrack; requestedBy: RequestedBy; at: string }> = [];

  async health(): Promise<{ ok: boolean; detail?: string }> {
    return { ok: true, detail: 'mock bridge siap (tidak ada koneksi ke Zen-Music)' };
  }

  async enqueue(track: ZenMusicTrack, requestedBy: RequestedBy): Promise<EnqueueResult> {
    this.enqueued.push({ track, requestedBy, at: new Date().toISOString() });
    logger.info(
      { trackId: track.id, title: track.title, author: requestedBy.displayName, transport: 'mock' },
      'Track diterima oleh bridge mock (tidak dikirim ke pemutar Zen-Music)'
    );
    return { accepted: true, position: this.enqueued.length, detail: 'mock' };
  }

  async skip(_requestedBy?: RequestedBy, reason?: string): Promise<{ ok: boolean; detail?: string }> {
    logger.warn({ reason, transport: 'mock' }, 'Skip diabaikan oleh bridge mock');
    return { ok: true, detail: 'mock' };
  }

  async replaceQueue(_tracks: ZenMusicTrack[]): Promise<{ ok: boolean }> {
    logger.warn({ transport: 'mock' }, 'replaceQueue diabaikan oleh bridge mock');
    return { ok: true };
  }

  async getSnapshot(): Promise<BridgeSnapshot> {
    return {
      active: false,
      status: 'idle',
      queue: this.enqueued.map((e) => e.track),
      queueIndex: 0,
    };
  }
}
