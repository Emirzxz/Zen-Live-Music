# Panduan Instalasi — Zen-Live-Music

## Prasyarat

- Node.js >= 18 (disarankan 20+)
- npm
- YouTube Data API v3 key (untuk mode real) — buat di [Google Cloud Console](https://console.cloud.google.com)
- Zen-Music API server berjalan (opsional untuk mode development; default `http://localhost:5173`)

## 1. Clone & install backend

```bash
git clone https://github.com/Emirzxz/Zen-Live-Music.git
cd Zen-Live-Music
npm install
```

## 2. Konfigurasi environment

```bash
cp .env.example .env
```

Isi `.env` (minimal untuk development):

```env
NODE_ENV=development
PORT=3001
HOST=0.0.0.0

YT_LIVE_CHAT_MODE=mock                 # ganti 'real' jika punya YouTube Data API v3 key
YT_API_KEY=                            # isi untuk mode real
YT_LIVE_VIDEO_ID=dQw4w9WgXcQ           # ID siaran YouTube Live yang akan dipantau
COMMAND_PREFIX=!
ADMIN_CHANNEL_IDS=                     # isi channel ID admin, pisahkan komma
MAX_REQUESTS_PER_USER=5
ADMIN_PRIORITY=true

ZEN_MUSIC_API_BASE=http://localhost:5173
ZEN_MUSIC_BRIDGE_TRANSPORT=mock        # mock | http | localFile
ADMIN_TOKEN=ganti_dengan_token_kuat    # wajib di production
```

## 3. Jalankan backend

Development (dengan auto-restart saat berkas berubah):
```bash
npm run dev
```

Production:
```bash
npm run build
npm run start
```

Backend akan mendengarkan di `http://0.0.0.0:3001`.

## 4. Jalankan frontend dashboard

```bash
cd web
npm install
npm run dev        # http://localhost:5174
```

Dalam mode development, Vite mem-proxy permintaan `/api` ke backend di port 3001.

Build produksi frontend:
```bash
cd web
npm run build      # output di web/dist
```

## 5. Verifikasi

```bash
# Backend sehat
curl http://localhost:3001/api/health

# Status dashboard (butuh ADMIN_TOKEN)
curl -s http://localhost:3001/api/dashboard/status -H "Authorization: Bearer <ADMIN_TOKEN>"
```

## Catatan integrasi Zen-Music

- Transport bridge default `mock` — tidak ada perubahan pada repository Zen-Music dan tidak ada koneksi ke pemutar Zen-Music.
- Untuk mengirim request ke pemutar Zen-Music secara nyata, gunakan transport `http` dan implemen­tasikan endpoint bridge di sisi Zen-Music sesuai `docs/BRIDGE_DESIGN.md` (butuh persetujuan terlebih dahulu).
- Repository Zen-Music **tidak diubah** oleh proyek ini.
