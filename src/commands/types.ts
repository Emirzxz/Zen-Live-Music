import type { YouTubeMessage } from '../youtube/client.js';
import type { QueueManager } from '../queue/manager.js';
import type { MusicSearch } from '../music/search.js';
import type { ZenMusicBridge } from '../integrations/zen-music/bridge.js';
import { Logger } from '../config/logger.js';

export interface CommandContext {
  queue: QueueManager;
  music: MusicSearch;
  bridge: ZenMusicBridge;
  logger: Logger;
  adminChannelIds: () => string[];
}

export type CommandHandler = (
  ctx: CommandContext,
  msg: YouTubeMessage,
  args: string[]
) => Promise<string | null>;

export interface CommandDef {
  name: string;
  description: string;
  adminOnly: boolean;
  handler: CommandHandler;
}
