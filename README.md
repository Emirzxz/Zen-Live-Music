# Zen-Live-Music

**Zen-Live-Music** adalah aplikasi companion untuk **Zen-Music** yang memantau YouTube Live Chat, mengenali perintah request lagu, mencari lagu melalui API Zen-Music, mengelola antrean request, dan mengirimkannya ke antrean pemutar Zen-Music (Media3/ExoPlayer native).

Zen-Live-Music **tidak menjadi pemutar musik mandiri** — playback tetap dilakukan oleh Zen-Music. Kedua repository berdiri sendiri; integrasi dilakukan melalui interface adapter yang terdokumentasi.

```
YouTube Live Chat
     ↓
Zen-Live-Music  (live chat listener → command parser → pencarian → antrean → bridge)
     ↓
Zen-Music Bridge/API  (adapter transport-agnostik)
     ↓
Zen-Music Player (Media3/ExoPlayer native)
```

## Fitur utama

1. **YouTube Live Chat Listener** — YouTube Data API v3 resmi (`liveChatMessages.list`), reconnect otomatis dengan backoff, tangani putus koneksi, abaikan pesan bot sendiri.
2. **Command System** — `!play <judul>`, `!skip` (admin), `!queue`, `!help`; prefix dan permission dapat dikonfigurasi.
3. **Music Search** — pencarian via API Zen-Music (`/api/musicmu/search` dengan fallback `/api/musicmu/ytsearch`), menangani hasil kosong dan error API.
4. **Queue Manager** — antrean otomatis, cegah duplikasi, batasi request per pengguna, persistensi file JSON (tidak hilang saat restart), prioritas admin.
5. **Zen-Music Integration** — adapter `ZenMusicBridge` dengan transport `mock` (default, aman), `http` (endpoint di sisi Zen-Music, butuh persetujuan), dan `localFile` (berkas bersama). Repository Zen-Music **tidak diubah**.
6. **Dashboard** — status koneksi, jumlah request, daftar antrean, riwayat, log aktivitas/error, tombol pause/resume listener, autentikasi token + rate limit.

## Struktur direktori

```
Zen-Live-Music/
├── src/                          # Backend (Node.js + TypeScript + Express)
│   ├── config/                   # Validasi env (zod), logger, buffer log
│   ├── youtube/                  # YouTube Data API v3 live chat client + listener
│   ├── commands/                 # Parser, registry, handler (!play, !skip, !queue, !help)
│   ├── music/                    # Klien pencarian ke API Zen-Music
│   ├── queue/                    # Pengelola antrean + penyimpanan JSON
│   ├── integrations/zen-music/   # Adapter bridge + transport (mock, http, localFile)
│   ├── dashboard/                # API REST untuk dashboard (autentikasi + rate limit)
│   ├── server.ts                 # Aplikasi Express
│   └── index.ts                  # Titik masuk & perantaian semua modul
├── web/                          # Frontend dashboard (React + Vite + TypeScript + Tailwind)
├── tests/                        # Uji unit (Vitest): parser, antrean, bridge
├── docs/                         # Dokumentasi arsitektur, bridge, API, instalasi
├── .env.example                  # Contoh variabel lingkungan (jangan commit .env)
├── package.json
└── tsconfig.json
```

## Instalasi & menjalankan

### Backend

```bash
cd Zen-Live-Music
npm install
cp .env.example .env
# Isi .env (minimal: YT_API_KEY, YT_LIVE_VIDEO_ID, ADMIN_TOKEN)
npm run dev          # development (tsx watch)
npm run start        # production (dist)
```

### Frontend dashboard

```bash
cd web
npm install          # atau ../npm run web:install
npm run dev          # http://localhost:5174 (proxy /api ke backend port 3001)
npm run build        # build produksi
```

## Variabel lingkungan (.env)

Salin `.env.example` ke `.env`. Kunci rahasia (API key, token) **tidak boleh dikomit**.

| Variabel | Keterangan |
|----------|------------|
| `YT_API_KEY` | YouTube Data API v3 key (wajib untuk mode real) |
| `YT_LIVE_CHAT_MODE` | `real` (default) atau `mock` (pengembangan tanpa kredensial) |
| `YT_LIVE_VIDEO_ID` / `YT_LIVE_URL` | ID atau URL siaran YouTube Live yang dipantau |
| `COMMAND_PREFIX` | Prefix perintah (default `!`) |
| `ADMIN_CHANNEL_IDS` | Daftar channel ID admin (pisahkan komma) |
| `MAX_REQUESTS_PER_USER` | Batas request aktif per user non-admin (default 5) |
| `ALLOW_DUPLICATE_REQUESTS` | Izinkan duplikasi (default false) |
| `ADMIN_PRIORITY` | Admin prioritas antrean (default true) |
| `ZEN_MUSIC_API_BASE` | URL API Zen-Music (default http://localhost:5173) |
| `ZEN_MUSIC_BRIDGE_TRANSPORT` | `mock` \| `http` \| `localFile` (default `mock`) |
| `ZEN_MUSIC_BRIDGE_URL` / `ZEN_MUSIC_BRIDGE_TOKEN` | Untuk transport http |
| `ADMIN_TOKEN` | Token autentikasi dashboard API |
| `QUEUE_STORE_PATH` | Lokasi berkas antrean persisten (default data/queue.json) |

## Contoh alur MVP

Penonton mengetik di YouTube Live Chat:

```
!play Bodas danra
```

Zen-Live-Music:
1. Menerima pesan via YouTube Data API v3 live chat.
2. Parser mengenali perintah `!play` dengan judul `Bodas danra`.
3. Mencari lagu via API Zen-Music (`/api/musicmu/search`).
4. Menambahkan ke antrean (cek duplikasi & batas per user).
5. Mengirim track ke pemutar Zen-Music via `ZenMusicBridge` (transport terkonfigurasi).

## Keamanan

- API key & credential disimpan di environment variables (`.env`, tidak dikomit).
- Semua input chat divalidasi; rate limit diterapkan pada API dashboard.
- Endpoint dashboard **tidak publik tanpa autentikasi** (`ADMIN_TOKEN`).
- Tidak ada pengiriman pesan otomatis ke live chat (anti-spam).
- Repository Zen-Music tidak diubah.

## Pengujian & build

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest
npm run build       # tsc ke dist/
```

Lihat `docs/` untuk arsitektur, desain bridge, referensi API, dan panduan instalasi lengkap.

## Lisensi

Private — Emirzxz.
