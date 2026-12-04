import type { CommandDef, CommandContext } from '../types.js';
import type { YouTubeMessage } from '../../youtube/client.js';
import { joinArgs } from '../parser.js';
import { adminChannelIds } from '../../config/env.js';
import { logger } from '../../config/logger.js';

export const play: CommandDef = {
  name: 'play',
  description: 'Request lagu ke antrean Zen-Music: !play <judul lagu>',
  adminOnly: false,
  handler: async (ctx, msg, args) => {
    const title = joinArgs(args);
    if (!title) {
      return 'Penggunaan: !play <judul lagu>';
    }

    const isAdmin = adminChannelIds().includes(msg.channelId);

    let tracks;
    try {
      const result = await ctx.music.search(title);
      if (result.error || !result.tracks || result.tracks.length === 0) {
        return `Lagu "${title}" tidak ditemukan. Coba judul yang berbeda.`;
      }
      tracks = result.tracks;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      ctx.logger.error({ err: message, title, author: msg.displayName }, 'Pencarian gagal saat handle !play');
      return 'Terjadi kesalahan saat mencari lagu. Coba lagi nanti.';
    }

    const track = tracks[0];
    const requestedBy = { displayName: msg.displayName, channelId: msg.channelId };

    const added = await ctx.queue.add(track, requestedBy, isAdmin);
    if (!added.ok) {
      if (added.reason === 'duplikat') return `Lagu "${track.title}" sudah ada dalam antrean.`;
      if (added.reason === 'limit_per_user') return `Anda telah mencapai batas request per pengguna.`;
      return 'Gagal menambahkan lagu ke antrean.';
    }

    let bridgeResult;
    try {
      bridgeResult = await ctx.bridge.enqueue(track, requestedBy);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      ctx.logger.error({ err: message, trackId: track.id }, 'Gagal mengirim ke bridge Zen-Music');
      return `Lagu "${track.title}" tersimpan dalam antrean lokal, tetapi gagal dikirim ke pemutar Zen-Music.`;
    }

    logger.info(
      {
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        author: msg.displayName,
        channelId: msg.channelId,
        admin: isAdmin,
        position: added.position,
        bridge: ctx.bridge.name,
        accepted: bridgeResult.accepted,
      },
      'Request lagu diproses'
    );

    const posisi = typeof added.position === 'number' ? added.position : '?';
    return `✅ Ditambahkan ke antrean: "${track.title}" — ${track.artist} (posisi ${posisi})`;
  },
};
