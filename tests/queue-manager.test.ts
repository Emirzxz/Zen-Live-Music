import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { QueueManager } from '../src/queue/manager.js';
import { JsonQueueStore } from '../src/queue/store.js';

const track = {
  id: 'vid1',
  title: 'Lagu Satu',
  artist: 'Artis A',
  artwork: 'https://i.ytimg.com/vi/vid1/hqdefault.jpg',
  durationSec: 200,
};

const requestedBy = { displayName: 'Penonton', channelId: 'UCuser1' };

describe('QueueManager', () => {
  let file: string;
  let store: JsonQueueStore;

  beforeEach(() => {
    file = path.join(os.tmpdir(), `zen-queue-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
    store = new JsonQueueStore(file);
  });

  afterEach(() => {
    try { fs.unlinkSync(file); } catch { /* ignore */ }
  });

  it('menambah entri ke antrean dan menampilkan daftar', async () => {
    const q = new QueueManager(store, { allowDuplicates: false, maxRequestsPerUser: 5, adminPriority: true });
    await q.init();
    const res = await q.add(track, requestedBy, false);
    expect(res.ok).toBe(true);
    expect(res.entry?.status).toBe('queued');

    const list = q.list();
    expect(list.length).toBe(1);
    expect(list[0].track.title).toBe('Lagu Satu');
    expect(q.stats().queued).toBe(1);
  });

  it('mencegah duplikasi lagu dalam antrean', async () => {
    const q = new QueueManager(store, { allowDuplicates: false, maxRequestsPerUser: 5, adminPriority: true });
    await q.init();
    await q.add(track, requestedBy, false);
    const res = await q.add(track, requestedBy, false);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('duplikat');
    expect(q.list().length).toBe(1);
  });

  it('membatasi request per pengguna non-admin', async () => {
    const q = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 2, adminPriority: true });
    await q.init();
    const t2 = { ...track, id: 'vid2', title: 'Lagu Dua' };
    const t3 = { ...track, id: 'vid3', title: 'Lagu Tiga' };
    await q.add(track, requestedBy, false);
    await q.add(t2, requestedBy, false);
    const res = await q.add(t3, requestedBy, false);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('limit_per_user');
  });

  it('admin melewati limit per pengguna dan diprioritaskan di depan', async () => {
    const q = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 1, adminPriority: true });
    await q.init();
    const admin = { displayName: 'Admin', channelId: 'UCadmin' };
    await q.add(track, requestedBy, false);
    const t2 = { ...track, id: 'vid2', title: 'Lagu Admin' };
    const res = await q.add(t2, admin, true);
    expect(res.ok).toBe(true);
    expect(res.position).toBe(0);
    const list = q.list();
    expect(list[0].track.title).toBe('Lagu Admin');
  });

  it("menandai skip antrean yang sedang diputar", async () => {
    const q = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 5, adminPriority: true });
    await q.init();
    await q.add(track, requestedBy, false);
    await q.markPlaying(0);
    expect(q.list()[0].status).toBe("playing");
    const skipped = await q.skip(0);
    expect(skipped).toBe(true);
    expect(q.list()[0].status).toBe("skipped");
  });

  it("menandai selesai setelah diputar", async () => {
    const q = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 5, adminPriority: true });
    await q.init();
    await q.add(track, requestedBy, false);
    await q.markPlaying(0);
    await q.markCompleted(0);
    expect(q.list()[0].status).toBe("completed");
    expect(q.stats().completed).toBe(1);
  });

  it('menghapus entri dan mengosongkan antrean', async () => {
    const q = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 5, adminPriority: true });
    await q.init();
    await q.add(track, requestedBy, false);
    const t2 = { ...track, id: 'vid2', title: 'Lagu Dua' };
    await q.add(t2, requestedBy, false);
    const id = q.list()[1].id;
    expect(await q.remove(id)).toBe(true);
    expect(q.list().length).toBe(1);
    const removed = await q.clear();
    expect(removed).toBe(1); // clear hanya menghapus entri queued
    expect(q.list().length).toBe(0);
  });

  it('menyimpan dan memulihkan antrean setelah restart (instance baru)', async () => {
    const q1 = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 5, adminPriority: true });
    await q1.init();
    await q1.add(track, requestedBy, false);

    const q2 = new QueueManager(store, { allowDuplicates: true, maxRequestsPerUser: 5, adminPriority: true });
    await q2.init();
    expect(q2.list().length).toBe(1);
    expect(q2.list()[0].track.id).toBe('vid1');
  });
});
