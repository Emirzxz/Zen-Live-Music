import { logger } from '../config/logger.js';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

export interface YouTubeMessage {
  messageId: string;
  channelId: string;
  displayName: string;
  message: string;
  publishedAt: string;
}

export interface ListLiveChatMessagesResult {
  items: YouTubeMessage[];
  nextPageToken: string | null;
  pollingIntervalMillis: number;
}

/** Ekstrak video ID dari URL YouTube atau ID murni. */
export function extractVideoId(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  // Already a raw video ID (11 chars, no slashes)
  if (/^[A-Za-z0-9_-]{10,12}$/.test(trimmed) && !trimmed.includes('/')) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    return url.searchParams.get('v') || null;
  } catch {
    return null;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    // YouTube Data API v3 calls are idempotent GETs; keep timeout modest.
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`YouTube API ${res.status}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

/**
 * Mengambil activeLiveChatId dari siaran YouTube Live melalui
 * YouTube Data API v3 (`videos.list`, part=liveStreamingDetails).
 * Hanya bekerja dengan API key dan siaran yang sedang aktif.
 */
export async function resolveLiveChatId(apiKey: string, videoId: string): Promise<string | null> {
  const url = `${YOUTUBE_API_BASE}/videos?part=liveStreamingDetails&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchJson<{
    items?: Array<{ liveStreamingDetails?: { activeLiveChatId?: string } }>;
  }>(url);
  const chatId = data.items?.[0]?.liveStreamingDetails?.activeLiveChatId || null;
  if (!chatId) {
    logger.warn({ videoId }, 'Tidak ada activeLiveChatId — pastikan siaran YouTube sedang LIVE');
  }
  return chatId;
}

export async function listLiveChatMessages(
  apiKey: string,
  liveChatId: string,
  pageToken: string | null
): Promise<ListLiveChatMessagesResult> {
  const qs = new URLSearchParams({
    liveChatId,
    part: 'snippet,authorDetails',
    key: apiKey,
    ...(pageToken ? { pageToken } : {}),
  });
  const url = `${YOUTUBE_API_BASE}/liveChat/messages?${qs}`;
  const data = await fetchJson<{
    items?: Array<{
      id: string;
      snippet: {
        publishedAt: string;
        displayMessage: string;
        authorChannelId?: string;
      };
      authorDetails: {
        channelId: string;
        displayName: string;
      };
    }>;
    nextPageToken?: string | null;
    pollingIntervalMillis?: number;
  }>(url);

  const items: YouTubeMessage[] = (data.items || []).map((it) => ({
    messageId: it.id,
    channelId: it.authorDetails.channelId,
    displayName: it.authorDetails.displayName,
    message: it.snippet.displayMessage,
    publishedAt: it.snippet.publishedAt,
  }));

  return {
    items,
    nextPageToken: data.nextPageToken ?? null,
    pollingIntervalMillis: data.pollingIntervalMillis ?? 5000,
  };
}
