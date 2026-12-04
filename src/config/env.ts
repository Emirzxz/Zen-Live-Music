import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(3001),
  HOST: z.string().default('0.0.0.0'),

  // YouTube Data API v3
  YT_API_KEY: z.string().optional(),
  YT_LIVE_VIDEO_ID: z.string().optional(),
  YT_LIVE_URL: z.string().optional(),
  YT_LIVE_CHAT_MODE: z.enum(['real', 'mock']).default('real'),
  BOT_CHANNEL_ID: z.string().optional(),

  // Command system
  COMMAND_PREFIX: z.string().default('!'),
  ADMIN_CHANNEL_IDS: z.string().default(''),
  MAX_REQUESTS_PER_USER: z.coerce.number().default(5),
  ALLOW_DUPLICATE_REQUESTS: z.coerce.boolean().default(false),
  ADMIN_PRIORITY: z.coerce.boolean().default(true),

  // Zen-Music API (catalog search only; repository NOT modified)
  ZEN_MUSIC_API_BASE: z.string().url().default('http://localhost:5173'),

  // Zen-Music bridge transport: mock | http | localFile
  ZEN_MUSIC_BRIDGE_TRANSPORT: z.enum(['mock', 'http', 'localFile']).default('mock'),
  ZEN_MUSIC_BRIDGE_URL: z.string().url().optional(),
  ZEN_MUSIC_BRIDGE_TOKEN: z.string().optional(),

  // Persistence
  QUEUE_STORE_PATH: z.string().default('data/queue.json'),
  PENDING_STORE_PATH: z.string().default('data/pending-requests.json'),

  // Dashboard auth
  ADMIN_TOKEN: z.string().optional(),
  LOG_LEVEL: z.string().default('info'),
});

export type Env = z.infer<typeof envSchema>;

let _env: Env | null = null;

/**
 * Memuat dan memvalidasi variabel lingkungan. Memastikan API key / secret
 * tidak pernah bocor ke dalam source code.
 */
export function loadEnv(): Env {
  if (_env) return _env;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = Object.keys(parsed.error.flatten().fieldErrors);
    throw new Error(
      `Konfigurasi environment tidak valid: ${missing.join(', ')}. Salin .env.example ke .env dan isi nilai yang diperlukan.`
    );
  }
  _env = parsed.data;
  return _env;
}

export function getEnv(): Env {
  if (!_env) return loadEnv();
  return _env;
}

export function isDev(): boolean {
  return getEnv().NODE_ENV === 'development';
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === 'production';
}

export function adminChannelIds(): string[] {
  const raw = getEnv().ADMIN_CHANNEL_IDS;
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

export function youtubeVideoId(): string | null {
  const env = getEnv();
  if (env.YT_LIVE_VIDEO_ID) return env.YT_LIVE_VIDEO_ID;
  if (env.YT_LIVE_URL) {
    try {
      const url = new URL(env.YT_LIVE_URL);
      return url.searchParams.get('v') || null;
    } catch {
      return null;
    }
  }
  return null;
}
