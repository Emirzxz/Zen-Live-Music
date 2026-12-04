export interface ZenMusicTrack {
  id: string;            // YouTube video ID
  title: string;
  artist: string;
  artwork: string;
  durationSec: number;
}

export interface RequestedBy {
  displayName: string;
  channelId: string;
}

export interface EnqueueResult {
  accepted: boolean;
  position?: number;
  reason?: string;
  detail?: unknown;
}

export interface BridgeSnapshot {
  active: boolean;
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'error' | 'unknown';
  queue: ZenMusicTrack[];
  queueIndex: number;
}

/**
 * Antarmuka adapter untuk komunikasi dengan pemutar Zen-Music (Media3/ExoPlayer native).
 *
 * Desain sengaja transport-agnostic sehingga cara mengirimkan track ke antrean
 * Zen-Music dapat diganti tanpa mengubah logika bisnis (command, queue, listener).
 *
 * Catatan keamanan: repository Zen-Music TIDAK diubah. Saat ini belum ada endpoint
 * HTTP terverifikasi di Zen-Music untuk menambahkan lagu ke antrean, jadi transport
 * default adalah `mock` (tercatat & disimpan antrean lokal, tidak mengubah pemutar
 * Zen-Music). Transport `http` menargetkan endpoint bridge yang harus diimplementasikan
 * di sisi Zen-Music dan memerlukan persetujuan serta perubahan terpisah pada repository
 * Zen-Music (lihat docs/BRIDGE_DESIGN.md).
 */
export interface ZenMusicBridge {
  name: string;
  health(): Promise<{ ok: boolean; detail?: string }>;
  enqueue(track: ZenMusicTrack, requestedBy: RequestedBy): Promise<EnqueueResult>;
  skip(requestedBy?: RequestedBy, reason?: string): Promise<{ ok: boolean; detail?: string }>;
  replaceQueue(tracks: ZenMusicTrack[]): Promise<{ ok: boolean }>;
  getSnapshot(): Promise<BridgeSnapshot>;
}

export function isZenMusicBridge(value: unknown): value is ZenMusicBridge {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as ZenMusicBridge).name === 'string' &&
    typeof (value as ZenMusicBridge).health === 'function' &&
    typeof (value as ZenMusicBridge).enqueue === 'function' &&
    typeof (value as ZenMusicBridge).skip === 'function' &&
    typeof (value as ZenMusicBridge).replaceQueue === 'function' &&
    typeof (value as ZenMusicBridge).getSnapshot === 'function'
  );
}
