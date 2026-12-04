import type { CommandDef, CommandContext } from '../types.js';
import type { YouTubeMessage } from '../../youtube/client.js';
import { adminChannelIds } from '../../config/env.js';
import { logger } from '../../config/logger.js';

export const skip: CommandDef = {
  name: 'skip',
  description: 'Lewati lagu saat ini (hanya admin): !skip',
  adminOnly: true,
  handler: async (ctx, msg, args) => {
    const isAdmin = adminChannelIds().includes(msg.channelId);
    if (!isAdmin) {
      return 'Perintah !skip hanya dapat digunakan oleh admin.';
    }

    const requestedBy = { displayName: msg.displayName, channelId: msg.channelId };

    const skipped = await ctx.queue.skip(0);
    if (!skipped) {
      return 'Tidak ada lagu dalam antrean yang dapat dilewati.';
    }

    try {
      await ctx.bridge.skip(requestedBy, 'Perintah !skip dari YouTube Live Chat');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      ctx.logger.error({ err: message }, 'Gagal mengirim skip ke bridge Zen-Music');
    }

    logger.info({ author: msg.displayName, channelId: msg.channelId }, 'Lagu saat ini dilewati via !skip');
    return '⏭️ Lagu saat ini dilewati.';
  },
};
