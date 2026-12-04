# Arsitektur — Zen-Live-Music

Zen-Live-Music adalah companion aplikasi untuk Zen-Music. Tanggung jawabnya terbatas pada live chat, command, pencarian, antrean request, dan monitoring. Pemutar musik utama tetap Zen-Music (Media3/ExoPlayer native di Android).

## Alur data (MVP)

```
YouTube Live Chat
     ↓  [src/youtube]  YouTube Data API v3 liveChatMessages.list (polling + reconnect)
Zen-Live-Music Listener
     ↓  [src/commands]  Command Parser (!play, !skip, !queue, !help) + permission
Command Service
     ↓  [src/music]     Pencarian lagu via API Zen-Music (/api/musicmu/search, fallback /ytsearch)
Music Search
     ↓  [src/queue]     Queue Manager: antrean, dedup, limit/user, prioritas admin, persistensi JSON
Queue Manager
     ↓  [src/integrations/zen-music]  ZenMusicBridge (adapter)
ZenMusicBridge
     ↓  transport terkonfigurasi (mock / http / localFile)
Zen-Music Player (Media3/ExoPlayer)
```

## Modul backend (`src/`)

| Modul | Tanggung jawab |
|-------|----------------|
| `src/config/` | Validasi env (Zod), logger terstruktur, buffer log untuk dashboard |
| `src/youtube/` | Klien YouTube Data API v3 + listener polling dengan reconnect/backoff & filter bot |
| `src/commands/` | Parser perintah, registry handler, service perintah (`!play`, `!skip`, `!queue`, `!help`) |
| `src/music/` | Klien pencarian ke API Zen-Music + normalisasi hasil ke `MusicTrack` |
| `src/queue/` | Pengelola antrean + `JsonQueueStore` (tulisan atomic, persistensi restart-safe) |
| `src/integrations/zen-music/` | Adapter `ZenMusicBridge` + transport `mock`, `http`, `localFile` |
| `src/dashboard/` | Controller + route API dashboard (status, antrean, riwayat, log, pause/resume, perintah manual) |
| `src/server.ts` | Aplikasi Express (CORS, rate limit, JSON, error handler) |
| `src/index.ts` | Perantaian semua modul, graceful shutdown |

## Frontend dashboard (`web/`)

React 18 + TypeScript + Vite + Tailwind CSS. Mengonsumsi backend API melalui relative URL `/api/dashboard` (dev server mem-proxy ke backend port 3001). Memuat status, antrean, riwayat, log, dan tombol kontrol listener dengan polling berkala.

## Keamanan arsitektur

- Kunci rahasia di environment variables, tidak ada token di source code.
- Semua input chat divalidasi (parser) dan dibatasi (rate limit API, limit request per user).
- Endpoint dashboard dilindungi `ADMIN_TOKEN` (bearer).
- Tidak ada pengiriman pesan otomatis ke YouTube live chat (anti-spam).
- Transport bridge default `mock` — tidak ada perubahan pada pemutar Zen-Music tanpa persetujuan.

## Pertukaran data utama

`MusicTrack` (dari pencarian Zen-Music):
```ts
{ id, title, artist, artwork, thumbnail, durationSec, source }
```

`QueueEntry` (antrean persisten):
```ts
{ id, track, requestedBy, requestedAt, status ('queued'|'playing'|'skipped'|'completed'), position }
```

`ZenMusicTrack` (kontrak bridge ke Zen-Music):
```ts
{ id, title, artist, artwork, durationSec }
```

Sinkronisasi dengan pemutar Zen-Music (jika transport `http` diimplementasikan di Zen-Music di kemudian hari) mengikuti format track native Zen-Music: `{id, title, artist, artwork, durationSec}`.
