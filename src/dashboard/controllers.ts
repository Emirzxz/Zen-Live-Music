import type { Request, Response } from 'express';
import type { YouTubeLiveChatListener } from '../youtube/listener.js';
import type { YouTubeMessage } from '../youtube/client.js';
import type { QueueManager } from '../queue/manager.js';
import type { MusicSearch } from '../music/search.js';
import type { ZenMusicBridge } from '../integrations/zen-music/bridge.js';
import type { CommandService } from '../commands/service.js';
import { logBuffer } from '../config/logger.js';
import { getEnv } from '../config/env.js';

export interface DashboardDeps {
  listener: YouTubeLiveChatListener;
  queue: QueueManager;
  music: MusicSearch;
  bridge: ZenMusicBridge;
  commandService: CommandService;
}

export class DashboardController {
  private listener: YouTubeLiveChatListener;
  private queue: QueueManager;
  private music: MusicSearch;
  private bridge: ZenMusicBridge;
  private commandService: CommandService;

  constructor(deps: DashboardDeps) {
    this.listener = deps.listener;
    this.queue = deps.queue;
    this.music = deps.music;
    this.bridge = deps.bridge;
    this.commandService = deps.commandService;
  }

  async status(_req: Request, res: Response): Promise<void> {
    const [queueStats, bridgeHealth, musicHealth] = await Promise.all([
      Promise.resolve(this.queue.stats()),
      this.bridge.health(),
      this.music.health(),
    ]);
    res.json({
      listener: this.listener.getStatus(),
      queue: queueStats,
      bridge: bridgeHealth,
      musicApi: musicHealth,
      prefix: getEnv().COMMAND_PREFIX || '!',
      transport: getEnv().ZEN_MUSIC_BRIDGE_TRANSPORT,
    });
  }

  async queueList(_req: Request, res: Response): Promise<void> {
    const entries = this.queue.list();
    res.json({ count: entries.length, entries });
  }

  async history(_req: Request, res: Response): Promise<void> {
    const entries = this.queue.list().filter((e) => e.status === 'completed' || e.status === 'skipped');
    res.json({ count: entries.length, entries });
  }

  async logs(_req: Request, res: Response): Promise<void> {
    const limit = Math.min(Number(_req.query.limit) || 100, 500);
    const entries = logBuffer.entries.slice(-limit);
    res.json({ count: entries.length, entries });
  }

  async pauseListener(_req: Request, res: Response): Promise<void> {
    this.listener.stop();
    res.json({ ok: true, message: 'Listener dihentikan' });
  }

  async resumeListener(_req: Request, res: Response): Promise<void> {
    try {
      const videoId = getEnv().YT_LIVE_VIDEO_ID || '';
      await this.listener.start(videoId || undefined);
      res.json({ ok: true, message: 'Listener dijalankan kembali', status: this.listener.getStatus() });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }

  async runCommand(req: Request, res: Response): Promise<void> {
    const { message } = req.body as { message?: string };
    if (!message || typeof message !== 'string') {
      res.status(400).json({ ok: false, error: 'Field message wajib diisi' });
      return;
    }
    const synthetic = {
      messageId: `dashboard-${Date.now()}`,
      channelId: 'dashboard',
      displayName: 'Dashboard',
      message,
      publishedAt: new Date().toISOString(),
    } as YouTubeMessage;
    const reply = await this.commandService.handleChatMessage(synthetic);
    res.json({ ok: true, reply });
  }
}
