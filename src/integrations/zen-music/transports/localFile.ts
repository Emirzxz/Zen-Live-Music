import * as fs from 'fs';
import * as path from 'path';
import type { ZenMusicBridge, ZenMusicTrack, RequestedBy, EnqueueResult, BridgeSnapshot } from '../bridge.js';
import { logger } from '../../../config/logger.js';
import { getEnv } from '../../../config/env.js';

/**
 * Transport berkas lokal: mencatat request antrean ke berkas JSON yang dapat
 * dibaca aplikasi Zen-Music yang berjalan di perangkat yang sama (atau penyimpanan
 * bersama). Tidak memodifikasi repository Zen-Music dan tidak mengekspos endpoint
 * publik. Cocok untuk skenario companion di mesin yang sama.
 */
export class LocalFileZenMusicBridge implements ZenMusicBridge {
  readonly name = 'localFile';
  private filePath: string;

  constructor(filePath?: string) {
    const env = getEnv();
    this.filePath = filePath || env.PENDING_STORE_PATH || 'data/pending-requests.json';
  }

  private ensureDir(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  private readPending(): Array<{ track: ZenMusicTrack; requestedBy: RequestedBy; at: string; id: string }> {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const raw = fs.readFileSync(this.filePath, 'utf8');
      if (!raw.trim()) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      logger.error({ err: (err as Error).message, file: this.filePath }, 'Gagal membaca pending-requests');
      return [];
    }
  }

  private writePending(items: Array<{ track: ZenMusicTrack; requestedBy: RequestedBy; at: string; id: string }>): void {
    this.ensureDir();
    const tmp = this.filePath + `.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  async health(): Promise<{ ok: boolean; detail?: string }> {
    try {
      this.ensureDir();
      return { ok: true, detail: `Berkas pending di ${this.filePath}` };
    } catch (err) {
      return { ok: false, detail: err instanceof Error ? err.message : String(err) };
    }
  }

  async enqueue(track: ZenMusicTrack, requestedBy: RequestedBy): Promise<EnqueueResult> {
    const items = this.readPending();
    const entry = {
      id: (globalThis as any).crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2),
      track,
      requestedBy,
      at: new Date().toISOString(),
    };
    items.push(entry);
    this.writePending(items);
    logger.info({ trackId: track.id, author: requestedBy.displayName, transport: 'localFile' }, 'Request ditulis ke berkas pending');
    return { accepted: true, position: items.length, detail: 'localFile' };
  }

  async skip(_requestedBy?: RequestedBy, reason?: string): Promise<{ ok: boolean; detail?: string }> {
    logger.warn({ reason, transport: 'localFile' }, 'Skip dicatat (bentuk berkas) — pemutar Zen-Music belum dikontrol');
    return { ok: true, detail: 'localFile' };
  }

  async replaceQueue(_tracks: ZenMusicTrack[]): Promise<{ ok: boolean }> {
    logger.warn({ transport: 'localFile' }, 'replaceQueue tidak didukung oleh transport localFile');
    return { ok: false };
  }

  async getSnapshot(): Promise<BridgeSnapshot> {
    const items = this.readPending();
    return {
      active: false,
      status: 'idle',
      queue: items.map((i) => i.track),
      queueIndex: 0,
    };
  }
}
