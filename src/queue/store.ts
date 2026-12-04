import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../config/logger.js';

export interface QueueEntry {
  id: string;
  track: {
    id: string;
    title: string;
    artist: string;
    artwork: string;
    durationSec: number;
  };
  requestedBy: {
    displayName: string;
    channelId: string;
  };
  requestedAt: string;
  status: 'queued' | 'playing' | 'skipped' | 'completed';
  position: number;
}

export interface QueueStore {
  read(): Promise<QueueEntry[]>;
  write(entries: QueueEntry[]): Promise<void>;
}

/** Penyimpanan antrean berbasis file JSON dengan tulisan atomic (anti korupsi saat crash/restart). */
export class JsonQueueStore implements QueueStore {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  private ensureDir(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async read(): Promise<QueueEntry[]> {
    try {
      await fs.promises.access(this.filePath);
      const raw = await fs.promises.readFile(this.filePath, 'utf8');
      if (!raw.trim()) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed as QueueEntry[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
      logger.error({ err: (err as Error).message, file: this.filePath }, 'Gagal membaca antrean');
      return [];
    }
  }

  async write(entries: QueueEntry[]): Promise<void> {
    this.ensureDir();
    const tmp = this.filePath + `.tmp.${process.pid}`;
    const data = JSON.stringify(entries, null, 2);
    await fs.promises.writeFile(tmp, data, 'utf8');
    await fs.promises.rename(tmp, this.filePath);
    logger.debug({ count: entries.length, file: this.filePath }, 'Antrean disimpan');
  }
}
