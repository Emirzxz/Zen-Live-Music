import type { YouTubeMessage } from '../youtube/client.js';
import type { CommandContext } from './types.js';
import type { QueueManager } from '../queue/manager.js';
import type { MusicSearch } from '../music/search.js';
import type { ZenMusicBridge } from '../integrations/zen-music/bridge.js';
import { getEnv, adminChannelIds } from '../config/env.js';
import { dispatch, getCommands, getCommandHelp } from './registry.js';
import { logger } from '../config/logger.js';

export interface CommandServiceDeps {
  queue: QueueManager;
  music: MusicSearch;
  bridge: ZenMusicBridge;
}

/**
 * Titik pengolahan perintah chat. Dipakai oleh listener (chat masuk) dan dapat
 * dipanggil oleh dashboard untuk eksekusi perintah manual.
 */
export class CommandService {
  readonly ctx: CommandContext;

  constructor(deps: CommandServiceDeps) {
    this.ctx = {
      queue: deps.queue,
      music: deps.music,
      bridge: deps.bridge,
      logger,
      adminChannelIds,
    };
  }

  /** Proses satu pesan masuk dari YouTube Live Chat. */
  async handleChatMessage(msg: YouTubeMessage): Promise<string | null> {
    const reply = await dispatch(this.ctx, msg, msg.message);
    if (reply) {
      logger.info({ reply, author: msg.displayName, channelId: msg.channelId }, 'Balasan perintah dicatat (tidak dikirim ke live chat)');
    }
    return reply;
  }

  getCommands() {
    return getCommands();
  }

  getHelp() {
    return getCommandHelp(getEnv().COMMAND_PREFIX || '!');
  }
}
