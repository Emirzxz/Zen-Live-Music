# Desain Bridge Zen-Music

## Temuan audit (repository Zen-Music, dibaca read-only)

Repository `Emirzxz/Zen-Music` dimiliki secara utuh:

- Stack: Capacitor 6 + React 18 + TypeScript + Vite + Tailwind; Android native Media3/ExoPlayer dalam `ZenPlaybackService`.
- Antrean & playback diatur sepenuhnya di sisi Android native melalui Capacitor plugin `ZenMedia` (`loadQueue`, `syncQueue`, `controlNative`, `getPlaybackSnapshot`).
- HTTP server Express (`server/apiRouter.cjs`, dipasang di `/api/musicmu`) hanya menyediakan katalog/pencarian/stream (`search`, `ytsearch`, `track`, `audio`, `stream`, dst.). **Tidak ada endpoint HTTP untuk menambahkan lagu ke antrean atau mengontrol pemutar.**
- Modul `musicmu-scrape.js` **wajib dipertahankan utuh** (tidak boleh dimodifikasi).

**Kesimpulan:** Pada saat audit, belum ada API terverifikasi di Zen-Music untuk mengirimkan lagu ke antrean pemutar. Karena brief melarang mengubah repository Zen-Music tanpa persetujuan, Zen-Live-Music tidak mengasumsikan adanya endpoint tersebut.

## Keputusan arsitektur: Adapter transport-agnostik

Zen-Live-Music mendefinisikan antarmuka `ZenMusicBridge` (di `src/integrations/zen-music/bridge.ts`) yang transport-agnostik, sehingga cara mengirimkan track ke antrean Zen-Music dapat diganti tanpa mengubah logika bisnis (listener, command, queue).

```ts
export interface ZenMusicBridge {
  name: string;
  health(): Promise<{ ok: boolean; detail?: string }>;
  enqueue(track: ZenMusicTrack, requestedBy: RequestedBy): Promise<EnqueueResult>;
  skip(requestedBy?: RequestedBy, reason?: string): Promise<{ ok: boolean; detail?: string }>;
  replaceQueue(tracks: ZenMusicTrack[]): Promise<{ ok: boolean }>;
  getSnapshot(): Promise<BridgeSnapshot>;
}
```

Transport yang tersedia (dipilih melalui `ZEN_MUSIC_BRIDGE_TRANSPORT`):

| Transport | Keterangan | Digunakan untuk |
|-----------|------------|-----------------|
| `mock` (default) | Menerima dan mencatat request, **tidak mengubah** pemutar Zen-Music. | Pengembangan & uji coba aman tanpa kredensial atau perubahan Zen-Music. |
| `http` | `POST` ke endpoint bridge di sisi Zen-Music (`ZEN_MUSIC_BRIDGE_URL`). | Produksi, setelah endpoint diimplementasikan di Zen-Music (butuh persetujuan). |
| `localFile` | Menulis request ke berkas JSON bersama (`data/pending-requests.json`). | Skenario companion di mesin yang sama, tanpa endpoint HTTP. |

## Kontrak dokumen endpoint HTTP (transport `http`)

Jika dipilih, bridge mengasumsikan endpoint berikut di sisi Zen-Music (BELUM diimplementasikan — butuh perubahan terpisah pada repository Zen-Music + persetujuan):

```
POST {ZEN_MUSIC_BRIDGE_URL}/queue
Header: Authorization: Bearer {ZEN_MUSIC_BRIDGE_TOKEN}
Body:   {
          action: 'enqueue',
          track: { id, title, artist, artwork, durationSec },
          requestedBy: { displayName, channelId },
          source: 'youtube-live',
          requestId: <uuid>
        }
Res:    { accepted: true, position: number, detail: any }

POST {ZEN_MUSIC_BRIDGE_URL}/queue/skip   (body: { reason })
GET  {ZEN_MUSIC_BRIDGE_URL}/queue/snapshot
```

## Langkah ke produksi

1. Dokulasikan kebutuhan endpoint bridge ke tim Zen-Music.
2. Minta persetujuan untuk menambahkan endpoint di repository Zen-Music (tidak mengubah `musicmu-scrape.js`).
3. Implementasikan endpoint di Zen-Music sesuai kontrak di atas.
4. Di Zen-Live-Music, set `ZEN_MUSIC_BRIDGE_TRANSPORT=http`, `ZEN_MUSIC_BRIDGE_URL`, dan `ZEN_MUSIC_BRIDGE_TOKEN`.
5. Jika persetujuan belum didapatkan, biarkan transport `mock` (antreman tetap tercatat & dapat diekspor, pemutar Zen-Music dikontrol secara manual).

## Keamanan bridge

- `ZEN_MUSIC_BRIDGE_TOKEN` untuk autentikasi transport `http`.
- Transport `http` hanya boleh diarahkan ke endpoint terpercaya (bukan publik tanpa autentikasi).
- Tidak ada endpoint publik di Zen-Live-Music tanpa autentikasi (dashboard dilindungi `ADMIN_TOKEN` + rate limit).
