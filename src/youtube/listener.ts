import { EventEmitter } from 'events';
import {
  extractVideoId,
  listLiveChatMessages,
  resolveLiveChatId,
  type YouTubeMessage,
} from './client.js';
import { getEnv, adminChannelIds, youtubeVideoId } from '../config/env.js';
import { logger } from '../config/logger.js';

export type ListenerStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'stopped' | 'error';

export interface ListenerStatusInfo {
  status: ListenerStatus;
  videoId: string | null;
  liveChatId: string | null;
  mode: 'real' | 'mock';
  messagesSeen: number;
  lastError: string | null;
  connectedAt: string | null;
}

export interface ListenerEvents {
  message: (msg: YouTubeMessage) => void;
  command: (msg: YouTubeMessage, command: string, args: string[]) => void;
  status: (info: ListenerStatusInfo) => void;
  error: (err: Error) => void;
}


const DEFAULT_POLL_MS = 5000;
const BACKOFF_BASE_MS = 2000;
const MAX_BACKOFF_MS = 30000;

export class YouTubeLiveChatListener extends EventEmitter  {
  private status: ListenerStatus = 'idle';
  private videoId: string | null = null;
  private liveChatId: string | null = null;
  private mode: 'real' | 'mock' = 'mock';
  private messagesSeen = 0;
  private lastError: string | null = null;
  private connectedAt: string | null = null;

  private stopRequested = false;
  private pollTimer: NodeJS.Timeout | null = null;
  private stopMock: NodeJS.Timeout | null = null;
  private pageToken: string | null = null;
  private processedIds = new Set<string>();
  private backoffMs = BACKOFF_BASE_MS;

  on<K extends keyof ListenerEvents>(event: K, listener: ListenerEvents[K]): this {
    super.on(event as string, listener as (...args: unknown[]) => void);
    return this;
  }

  emit<K extends keyof ListenerEvents>(event: K, ...args: Parameters<ListenerEvents[K]>): boolean {
    return super.emit(event as string, ...args);
  }

  getStatus(): ListenerStatusInfo {
    return {
      status: this.status,
      videoId: this.videoId,
      liveChatId: this.liveChatId,
      mode: this.mode,
      messagesSeen: this.messagesSeen,
      lastError: this.lastError,
      connectedAt: this.connectedAt,
    };
  }

  async start(videoIdOrUrl?: string): Promise<void> {
    if (this.status === 'connected' || this.status === 'connecting') {
      logger.warn('Listener sudah berjalan');
      return;
    }
    this.stopRequested = false;
    this.processedIds.clear();

    const env = getEnv();
    const input = videoIdOrUrl || env.YT_LIVE_URL || env.YT_LIVE_VIDEO_ID || '';
    const videoId = extractVideoId(input);
    this.videoId = videoId;

    if (!videoId) {
      this.setStatus('error');
      this.lastError = 'YouTube Live video ID/URL tidak ditemukan di argumen atau env (YT_LIVE_VIDEO_ID / YT_LIVE_URL)';
      this.emit('error', new Error(this.lastError));
      return;
    }

    this.mode = env.YT_LIVE_CHAT_MODE === 'mock' ? 'mock' : 'real';

    if (this.mode === 'mock') {
      logger.warn({ videoId }, 'Mode MOCK diaktifkan — live chat disimulasi, tidak ada data YouTube nyata');
      this.setStatus('connected');
      this.startMockPolling();
      return;
    }

    if (!env.YT_API_KEY) {
      this.setStatus('error');
      this.lastError = 'YT_API_KEY wajib diisi untuk mode real. Atau set YT_LIVE_CHAT_MODE=mock untuk pengembangan.';
      this.emit('error', new Error(this.lastError));
      return;
    }

    await this.connectReal(videoId);
  }

  private async connectReal(videoId: string): Promise<void> {
    this.setStatus('connecting');
    try {
      const chatId = await resolveLiveChatId(getEnv().YT_API_KEY!, videoId);
      if (!chatId) {
        throw new Error('Tidak dapat mengambil activeLiveChatId dari YouTube Data API');
      }
      this.liveChatId = chatId;
      this.pageToken = null;
      this.backoffMs = BACKOFF_BASE_MS;
      this.setStatus('connected');
      logger.info({ liveChatId: this.liveChatId }, 'Terhubung ke YouTube Live Chat');
      this.pollOnce();
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      logger.error({ err: this.lastError }, 'Gagal terhubung ke YouTube Live Chat');
      this.setStatus('reconnecting');
      this.scheduleReconnect();
    }
  }

  private startMockPolling(): void {
    const simulated: Array<{ message: string; name: string; channelId: string }> = [
      { message: '!play Bodas danra', name: 'Penonton A', channelId: 'UCmock1' },
      { message: '!queue', name: 'Penonton B', channelId: 'UCmock2' },
      { message: '!play Keroncong Tigo Sako', name: 'Penonton C', channelId: 'UCmock1' },
      { message: '!help', name: 'Penonton D', channelId: 'UCmock3' },
    ];
    let i = 0;
    this.stopMock = setInterval(() => {
      const m = simulated[i % simulated.length];
      i += 1;
      this.handleMessage({
        messageId: `mock-${Date.now()}-${i}`,
        channelId: m.channelId,
        displayName: m.name,
        message: m.message,
        publishedAt: new Date().toISOString(),
      });
    }, 8000);
  }

  private async pollOnce(): Promise<void> {
    if (this.stopRequested || !this.liveChatId || this.status !== 'connected') return;

    try {
      const env = getEnv();
      const result = await listLiveChatMessages(env.YT_API_KEY!, this.liveChatId, this.pageToken);
      this.pageToken = result.nextPageToken;
      for (const msg of result.items) {
        if (this.processedIds.has(msg.messageId)) continue;
        this.processedIds.add(msg.messageId);
        if (this.processedIds.size > 5000) this.processedIds.clear();
        this.handleMessage(msg);
      }
      this.messagesSeen += result.items.length;
      const interval = Math.max(result.pollingIntervalMillis, DEFAULT_POLL_MS);
      this.pollTimer = setTimeout(() => this.pollOnce(), interval);
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      logger.error({ err: this.lastError, liveChatId: this.liveChatId }, 'Gagal polling live chat');
      this.setStatus('reconnecting');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.stopRequested) return;
    logger.warn({ backoffMs: this.backoffMs }, 'Reconnect YouTube Live Chat setelah backoff');
    this.pollTimer = setTimeout(() => {
      if (this.stopRequested) return;
      const vid = this.videoId;
      this.videoId = null;
      this.liveChatId = null;
      this.pageToken = null;
      this.connectReal(vid!);
    }, this.backoffMs);
    this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS);
  }

  private handleMessage(msg: YouTubeMessage): void {
    this.messagesSeen += 1;
    const env = getEnv();
    if (env.BOT_CHANNEL_ID && msg.channelId === env.BOT_CHANNEL_ID) return;

    this.emit('message', msg);

    const prefix = env.COMMAND_PREFIX || '!';
    if (msg.message.startsWith(prefix)) {
      const rest = msg.message.slice(prefix.length).trim();
      const [command, ...args] = rest.split(/\s+/);
      if (command) {
        logger.info({ command, args, author: msg.displayName, channelId: msg.channelId }, 'Perintah chat diterima');
        this.emit('command', msg, command.toLowerCase(), args);
      }
    }
  }

  stop(): void {
    this.stopRequested = true;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.stopMock) clearInterval(this.stopMock);
    this.pollTimer = null;
    this.stopMock = null;
    this.pageToken = null;
    this.setStatus('stopped');
    logger.info('YouTube Live Chat listener dihentikan');
  }

  private setStatus(status: ListenerStatus): void {
    this.status = status;
    if (status === 'connected') this.connectedAt = new Date().toISOString();
    if (status === 'stopped') this.connectedAt = null;
    this.emit('status', this.getStatus());
  }
}
