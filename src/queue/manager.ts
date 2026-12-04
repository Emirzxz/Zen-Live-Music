import { randomUUID } from 'crypto';
import { JsonQueueStore, type QueueEntry } from './store.js';
import { logger } from '../config/logger.js';
import { adminChannelIds } from '../config/env.js';

export interface QueueOptions {
  allowDuplicates: boolean;
  maxRequestsPerUser: number;
  adminPriority: boolean;
}

export interface AddResult {
  ok: boolean;
  entry?: QueueEntry;
  reason?: string;
  position?: number;
}

export interface QueueStats {
  total: number;
  queued: number;
  playing: number;
  skipped: number;
  completed: number;
  uniqueUsers: number;
}

/**
 * Pengelola antrean request musik.
 * - Mencegah duplikasi (konfigurabel)
 * - Batasi request per pengguna non-admin
 * - Prioritas admin (masuk ke depan antrean & melewati limit per user)
 * - Persisten ke file JSON agar tidak hilang saat restart
 */
export class QueueManager {
  private entries: QueueEntry[] = [];
  private readonly store: JsonQueueStore;
  private readonly opts: QueueOptions;

  constructor(store: JsonQueueStore, opts: QueueOptions) {
    this.store = store;
    this.opts = opts;
  }

  async init(): Promise<void> {
    this.entries = await this.store.read();
    // Normalisasi ulang posisi setelah pemulihan.
    this.reindex();
    await this.persist();
    logger.info({ count: this.entries.length }, 'Antrean dipulihkan dari penyimpanan');
  }

  private reindex(): void {
    this.entries.forEach((e, i) => {
      e.position = i;
      if (e.status === 'queued' && i === 0) e.status = 'queued';
    });
  }

  private persist(): Promise<void> {
    return this.store.write(this.entries);
  }

  /** Daftar semua entri antrean (urutan posisi). */
  list(): QueueEntry[] {
    return [...this.entries];
  }

  /** Statistik antrean. */
  stats(): QueueStats {
    const counts = { queued: 0, playing: 0, skipped: 0, completed: 0 };
    const users = new Set<string>();
    for (const e of this.entries) {
      counts[e.status as keyof typeof counts] += 1;
      users.add(e.requestedBy.channelId);
    }
    return {
      total: this.entries.length,
      queued: counts.queued,
      playing: counts.playing,
      skipped: counts.skipped,
      completed: counts.completed,
      uniqueUsers: users.size,
    };
  }

  /** Cari entri aktif (belum selesai/dilewati) milik pengguna. */
  private activeCountFor(channelId: string): number {
    return this.entries.filter(
      (e) => e.requestedBy.channelId === channelId &&
             (e.status === 'queued' || e.status === 'playing')
    ).length;
  }

  private isDuplicate(trackId: string): boolean {
    return this.entries.some(
      (e) => e.track.id === trackId && (e.status === 'queued' || e.status === 'playing')
    );
  }

  /**
   * Tambahkan lagu ke antrean.
   * Admin: prioritas (posisi depan), tidak terbatas oleh maxRequestsPerUser.
   */
  async add(
    track: QueueEntry['track'],
    requestedBy: QueueEntry['requestedBy'],
    isAdmin = false
  ): Promise<AddResult> {
    // Duplikasi
    if (!this.opts.allowDuplicates && this.isDuplicate(track.id)) {
      return { ok: false, reason: 'duplikat', position: -1 };
    }

    // Limit per user (bukan admin)
    if (!isAdmin && this.activeCountFor(requestedBy.channelId) >= this.opts.maxRequestsPerUser) {
      return { ok: false, reason: 'limit_per_user', position: -1 };
    }

    const entry: QueueEntry = {
      id: randomUUID(),
      track,
      requestedBy,
      requestedAt: new Date().toISOString(),
      status: 'queued',
      position: 0,
    };

    if (isAdmin && this.opts.adminPriority) {
      // Sisipkan di depan antrean (di belakang yang sedang playing jika ada).
      const playingIdx = this.entries.findIndex((e) => e.status === 'playing');
      const insertAt = playingIdx >= 0 ? playingIdx + 1 : 0;
      this.entries.splice(insertAt, 0, entry);
      logger.info({ trackId: track.id, author: requestedBy.displayName, admin: true }, 'Request admin diprioritaskan');
    } else {
      this.entries.push(entry);
    }

    this.reindex();
    await this.persist();

    return { ok: true, entry, position: entry.position };
  }

  /** Tandai entri pada posisi index sebagai dilewati (skip). Hanya antrean yang belum diputar. */
  async skip(index: number): Promise<boolean> {
    const entry = this.entries.find((e) => e.position === index && (e.status === 'queued' || e.status === 'playing'));
    if (!entry) return false;
    entry.status = 'skipped';
    await this.persist();
    logger.info({ position: index, trackId: entry.track.id }, 'Antrean dilewati');
    return true;
  }

  /** Tandai entri sebagai sedang diputar. */
  async markPlaying(position: number): Promise<boolean> {
    const entry = this.entries.find((e) => e.position === position && e.status === 'queued');
    if (!entry) return false;
    // Tandai semua queued sebelumnya sebagai completed (diasumsikan sudah diputar).
    for (const e of this.entries) {
      if (e.status === 'queued' && e.position < position) e.status = 'completed';
    }
    entry.status = 'playing';
    await this.persist();
    return true;
  }

  /** Tandai entri sebagai selesai diputar. */
  async markCompleted(position: number): Promise<boolean> {
    const entry = this.entries.find((e) => e.position === position && e.status === 'playing');
    if (!entry) return false;
    entry.status = 'completed';
    await this.persist();
    return true;
  }

  /** Hapus entri dari antrean (queued/playing). */
  async remove(entryId: string): Promise<boolean> {
    const idx = this.entries.findIndex((e) => e.id === entryId);
    if (idx === -1) return false;
    this.entries.splice(idx, 1);
    this.reindex();
    await this.persist();
    return true;
  }

  /** Kosongkan antrean yang belum diputar. */
  async clear(): Promise<number> {
    const removed = this.entries.filter((e) => e.status === 'queued').length;
    this.entries = this.entries.filter((e) => e.status !== 'queued');
    await this.persist();
    return removed;
  }
}
