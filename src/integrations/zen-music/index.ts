import type { ZenMusicBridge } from './bridge.js';
import { MockZenMusicBridge } from './transports/mock.js';
import { HttpZenMusicBridge } from './transports/http.js';
import { LocalFileZenMusicBridge } from './transports/localFile.js';
import { getEnv } from '../../config/env.js';
import { logger } from '../../config/logger.js';

/**
 * Buat instance bridge sesuai ZEN_MUSIC_BRIDGE_TRANSPORT.
 * Default = mock (aman, tidak mengubah pemutar Zen-Music).
 */
export function createZenMusicBridge(): ZenMusicBridge {
  const env = getEnv();
  switch (env.ZEN_MUSIC_BRIDGE_TRANSPORT) {
    case 'http':
      if (!env.ZEN_MUSIC_BRIDGE_URL) {
        logger.warn('ZEN_MUSIC_BRIDGE_TRANSPORT=http tapi ZEN_MUSIC_BRIDGE_URL kosong — fallback ke mock');
        return new MockZenMusicBridge();
      }
      logger.info({ url: env.ZEN_MUSIC_BRIDGE_URL }, 'Bridge transport: HTTP');
      return new HttpZenMusicBridge();
    case 'localFile':
      logger.info({ path: env.PENDING_STORE_PATH }, 'Bridge transport: localFile');
      return new LocalFileZenMusicBridge();
    case 'mock':
    default:
      logger.info('Bridge transport: MOCK (tidak ada perubahan pada pemutar Zen-Music)');
      return new MockZenMusicBridge();
  }
}
