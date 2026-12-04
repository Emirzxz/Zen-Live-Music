import type { CommandDef, CommandContext } from '../types.js';
import type { YouTubeMessage } from '../../youtube/client.js';
import { getEnv } from '../../config/env.js';

export const help: CommandDef = {
  name: 'help',
  description: 'Tampilkan daftar perintah: !help',
  adminOnly: false,
  handler: async (_ctx, _msg, _args) => {
    const prefix = getEnv().COMMAND_PREFIX || '!';
    return `Perintah tersedia (prefix "${prefix}"):
${prefix}play <judul>  — Request lagu ke antrean Zen-Music
${prefix}skip          — Lewati lagu saat ini (hanya admin)
${prefix}queue         — Lihat isi antrean
${prefix}help          — Tampilkan bantuan ini

Catatan: balasan perintah dicatat dalam log dashboard, tidak dikirim otomatis ke live chat.`;
  },
};
