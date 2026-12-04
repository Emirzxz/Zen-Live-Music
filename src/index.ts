import dotenv from 'dotenv';
import { createServer } from './server.js';
import { JsonQueueStore } from './queue/store.js';
import { QueueManager } from './queue/manager.js';
import { MusicSearch } from './music/search.js';
import { ZenMusicApiClient } from './music/client.js';
import { createZenMusicBridge } from './integrations/zen-music/index.js';
import { YouTubeLiveChatListener } from './youtube/listener.js';
import { CommandService } from './commands/service.js';
import { getEnv, adminChannelIds } from './config/env.js';
import { logger } from './config/logger.js';

// Muat berkas .env ke process.env agar konfigurasi tersedia tanpa di-hardcode.
dotenv.config();

async function main() {
  const env = getEnv();
  logger.info({ env: env.NODE_ENV, port: env.PORT, transport: env.ZEN_MUSIC_BRIDGE_TRANSPORT }, 'Memulai Zen-Live-Music');

  // 1. Antrean persisten
  const store = new JsonQueueStore(env.QUEUE_STORE_PATH);
  const queue = new QueueManager(store, {
    allowDuplicates: env.ALLOW_DUPLICATE_REQUESTS,
    maxRequestsPerUser: env.MAX_REQUESTS_PER_USER,
    adminPriority: env.ADMIN_PRIORITY,
  });
  await queue.init();

  // 2. Pencarian musik via API Zen-Music
  const music = new MusicSearch(new ZenMusicApiClient());

  // 3. Bridge ke pemutar Zen-Music (adapter)
  const bridge = createZenMusicBridge();

  // 4. Layanan perintah
  const commandService = new CommandService({ queue, music, bridge });

  // 5. Listener YouTube Live Chat
  const listener = new YouTubeLiveChatListener();

  listener.on('message', (msg) => {
    logger.debug({ channelId: msg.channelId, author: msg.displayName, message: msg.message }, 'Pesan chat masuk');
  });

  listener.on('command', async (msg, command, args) => {
    logger.info({ command, args, author: msg.displayName }, 'Perintah terdeteksi');
    const reply = await commandService.handleChatMessage(msg);
    if (reply) {
      logger.info({ reply, command, author: msg.displayName }, 'Hasil perintah (dicatat log, tidak dikirim ke chat)');
    }
  });

  listener.on('status', (info) => {
    logger.info({ listener: info }, 'Status listener berubah');
  });

  listener.on('error', (err) => {
    logger.error({ err: err.message }, 'Error listener');
  });

  // Jalankan listener (video ID diambil dari env)
  const videoId = env.YT_LIVE_VIDEO_ID || undefined;
  await listener.start(videoId);

  // 6. Server HTTP + dashboard API
  const app = createServer({ listener, queue, music, bridge, commandService });
  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info({ port: env.PORT, host: env.HOST }, `Server HTTP mendengarkan di http://${env.HOST}:${env.PORT}`);
  });

  // Shutdown graceful
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Menerima sinyal shutdown, mematikan...');
    listener.stop();
    server.close(() => {
      logger.info('Server HTTP dihentikan');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.error({ err: err instanceof Error ? err.message : String(err), stack: (err as Error)?.stack }, 'Gagal memulai aplikasi');
  process.exit(1);
});
