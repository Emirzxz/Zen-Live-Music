# Referensi API Dashboard — Zen-Live-Music

Semua endpoint ada di prefix `/api/dashboard` dan membutuhkan autentikasi bearer token (`Authorization: Bearer <ADMIN_TOKEN>`), kecuali ketika `ADMIN_TOKEN` tidak diisi (mode development, tidak disarankan untuk production). Rate limit: 60 permintaan per menit per IP.

## GET /api/status (alias /api/dashboard/status)

Mengembalikan status keseluruhan aplikasi.

**Respons:**
```json
{
  "listener": {
    "status": "idle|connecting|connected|reconnecting|stopped|error",
    "mode": "real|mock",
    "videoId": "string|null",
    "liveChatId": "string|null",
    "messagesSeen": 0,
    "lastError": "string|null",
    "connectedAt": "string|null"
  },
  "queue": {
    "total": 0, "queued": 0, "playing": 0, "skipped": 0, "completed": 0, "uniqueUsers": 0
  },
  "bridge": { "ok": true, "detail": "string" },
  "musicApi": { "ok": true, "detail": "string" },
  "prefix": "!",
  "transport": "mock"
}
```

## GET /api/dashboard/queue

Daftar antrean aktif (queued + playing).

**Respons:** `{ "count": n, "entries": [ QueueEntry ] }`

## GET /api/dashboard/history

Riwayat request (completed + skipped).

**Respons:** `{ "count": n, "entries": [ QueueEntry ] }`

## GET /api/dashboard/logs?limit=100

Log aktivitas & error terbaru.

**Respons:** `{ "count": n, "entries": [ LogEntry ] }`

## POST /api/dashboard/listener/pause

Menghentikan listener YouTube Live Chat.

## POST /api/dashboard/listener/resume

Menjalankan kembali listener (menggunakan `YT_LIVE_VIDEO_ID` dari env).

## POST /api/dashboard/command

Eksekusi perintah secara manual dari dashboard. Balasan tidak dikirim ke live chat (anti-spam), hanya dikembalikan dalam respons dan dicatat log.

**Body:** `{ "message": "!play Judul Lagu" }`
**Respons:** `{ "ok": true, "reply": "string" }`

## Tipe data

```ts
QueueEntry = {
  id: string;
  track: { id: string; title: string; artist: string; artwork: string; durationSec: number };
  requestedBy: { displayName: string; channelId: string };
  requestedAt: string;       // ISO 8601
  status: 'queued' | 'playing' | 'skipped' | 'completed';
  position: number;
}

LogEntry = {
  level: string; time: string; msg: string; [key: string]: unknown;
}
```

## Contoh (cURL)

```bash
TOKEN=devtoken123
BASE=http://localhost:3001/api/dashboard

curl -s "$BASE/status" -H "Authorization: Bearer $TOKEN"
curl -s "$BASE/queue" -H "Authorization: Bearer $TOKEN"
curl -s -X POST "$BASE/command" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"message":"!play Bodas danra"}'
curl -s -X POST "$BASE/listener/pause" -H "Authorization: Bearer $TOKEN"
curl -s -X POST "$BASE/listener/resume" -H "Authorization: Bearer $TOKEN"
```

## Kode error umum

- `401` — Autentikasi diperlukan.
- `429` — Terlalu banyak permintaan (rate limit).
- `503` — Layanan Musik / bridge tidak tersedia.
