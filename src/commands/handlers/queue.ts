import type { CommandDef, CommandContext } from '../types.js';
import type { YouTubeMessage } from '../../youtube/client.js';

export const queue: CommandDef = {
  name: 'queue',
  description: 'Lihat isi antrean lagu: !queue',
  adminOnly: false,
  handler: async (ctx) => {
    const entries = ctx.queue.list();
    if (entries.length === 0) {
      return 'Antrean kosong.';
    }

    const lines = entries
      .filter((e) => e.status === 'queued' || e.status === 'playing')
      .map((e) => {
        const mark = e.status === 'playing' ? '▶️' : '⏳';
        return `${mark} ${e.position + 1}. ${e.track.title} — ${e.track.artist} (${e.requestedBy.displayName})`;
      });

    if (lines.length === 0) return 'Tidak ada antrean aktif.';
    return `Antrean:\n${lines.join('\n')}`;
  },
};
