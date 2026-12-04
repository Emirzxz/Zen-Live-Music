import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { MockZenMusicBridge } from '../src/integrations/zen-music/transports/mock.js';
import { HttpZenMusicBridge } from '../src/integrations/zen-music/transports/http.js';
import { LocalFileZenMusicBridge } from '../src/integrations/zen-music/transports/localFile.js';
import type { ZenMusicTrack, RequestedBy } from '../src/integrations/zen-music/bridge.js';

const track: ZenMusicTrack = {
  id: 'vid1',
  title: 'Lagu Satu',
  artist: 'Artis A',
  artwork: 'https://i.ytimg.com/vi/vid1/hqdefault.jpg',
  durationSec: 200,
};
const requestedBy: RequestedBy = { displayName: 'Penonton', channelId: 'UCuser1' };

describe('MockZenMusicBridge', () => {
  it('terima enqueue tanpa mengubah pemutar (default aman)', async () => {
    const b = new MockZenMusicBridge();
    expect(await b.health()).toMatchObject({ ok: true });
    const res = await b.enqueue(track, requestedBy);
    expect(res.accepted).toBe(true);
    const snap = await b.getSnapshot();
    expect(snap.queue.length).toBe(1);
    expect(snap.queue[0].id).toBe('vid1');
  });
});

describe('HttpZenMusicBridge', () => {
  it('menolak jika URL bridge tidak diisi', async () => {
    const b = new HttpZenMusicBridge(undefined, undefined);
    await expect(b.health()).resolves.toMatchObject({ ok: false });
  });
});

describe('LocalFileZenMusicBridge', () => {
  it('menulis pending request ke berkas JSON', async () => {
    const file = path.join(os.tmpdir(), `zen-pending-test-${Date.now()}.json`);
    try {
      const b = new LocalFileZenMusicBridge(file);
      expect(await b.health()).toMatchObject({ ok: true });
      const res = await b.enqueue(track, requestedBy);
      expect(res.accepted).toBe(true);

      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      expect(parsed.length).toBe(1);
      expect(parsed[0].track.id).toBe('vid1');
    } finally {
      try { fs.unlinkSync(file); } catch { /* ignore */ }
    }
  });
});
