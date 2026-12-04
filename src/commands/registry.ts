import type { CommandDef, CommandContext } from './types.js';
import type { YouTubeMessage } from '../youtube/client.js';
import { play } from './handlers/play.js';
import { skip } from './handlers/skip.js';
import { queue } from './handlers/queue.js';
import { help } from './handlers/help.js';
import { parseCommand } from './parser.js';
import { logger } from '../config/logger.js';
import { getEnv, adminChannelIds } from '../config/env.js';

const COMMANDS: CommandDef[] = [play, skip, queue, help];

export function getCommands(): CommandDef[] {
  return [...COMMANDS];
}

export function getCommandHelp(prefix: string): string {
  const lines = COMMANDS.map((c) => {
    const mark = c.adminOnly ? ' (admin)' : '';
    return `${prefix}${c.name} — ${c.description}${mark}`;
  });
  return `Perintah tersedia (prefix "${prefix}"):\n${lines.join('\n')}`;
}

/**
 * Dispatch pesan chat ke handler perintah yang sesuai.
 * Mengembalikan teks balasan (dicatat log; TIDAK dikirim otomatis ke live chat
 * untuk menghindari spam, sesuai kebijakan keamanan).
 */
export async function dispatch(
  ctx: CommandContext,
  msg: YouTubeMessage,
  message: string
): Promise<string | null> {
  const prefix = getEnv().COMMAND_PREFIX || '!';
  const parsed = parseCommand(message, prefix);
  if (!parsed) return null;

  const def = COMMANDS.find((c) => c.name === parsed.command);
  if (!def) {
    logger.debug({ command: parsed.command, author: msg.displayName }, 'Perintah tidak dikenal diabaikan');
    return null;
  }

  // Admin-only dicek di sini agar informasi channel pengirim tersedia.
  if (def.adminOnly && !adminChannelIds().includes(msg.channelId)) {
    return `Perintah !${def.name} hanya dapat digunakan oleh admin.`;
  }

  try {
    const reply = await def.handler(ctx, msg, parsed.args);
    return reply;
  } catch (err) {
    const messageErr = err instanceof Error ? err.message : String(err);
    logger.error({ err: messageErr, command: def.name, author: msg.displayName }, 'Gagal mengeksekusi perintah');
    return `Terjadi kesalahan saat menjalankan !${def.name}.`;
  }
}
