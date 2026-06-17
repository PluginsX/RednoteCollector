import type { NoteItem, NoteType } from './types';
import { extractNoteIdFromHref, SELECTORS } from './selectors';

declare global {
  interface Window {
    __INITIAL_STATE__?: InitialState;
  }
}

interface InitialState {
  user?: {
    activeTab?: { index?: number };
    notes?: RawNote[][];
    noteQueries?: { hasMore?: boolean; cursor?: string }[];
  };
  note?: {
    noteDetailMap?: Record<string, { note?: RawNoteDetail }>;
  };
}

interface RawNote {
  id?: string;
  xsecToken?: string;
  index?: number;
  noteCard?: {
    type?: string;
    noteId?: string;
    displayTitle?: string;
    xsecToken?: string;
    time?: number;
    interactInfo?: { likedCount?: string; sticky?: boolean };
  };
}

export interface RawNoteDetail {
  noteId?: string;
  type?: string;
  title?: string;
  desc?: string;
  time?: number;
  ipLocation?: string;
  tagList?: { id?: string; name?: string; type?: string }[];
  interactInfo?: { likedCount?: string };
  user?: { nickname?: string; userId?: string; avatar?: string };
  video?: RawVideoData;
  imageList?: ImageItem[];
}

/** Flexible video data – XHS stores video URLs in various nested paths. */
interface RawVideoData {
  consumer?: Record<string, unknown>;
  media?: {
    stream?: Record<string, RawStreamEntry[]>;
  };
  /** Allow arbitrary extra fields that XHS may add in future versions. */
  [key: string]: unknown;
}

interface RawStreamEntry {
  master_url?: string;
  url?: string;
  backup_urls?: string[];
  [key: string]: unknown;
}

interface ImageItem {
  urlDefault?: string;
  url?: string;
  originUrl?: string;
  originalUrl?: string;
  infoList?: { url?: string; imageScene?: string }[];
  stream?: { h264?: { master_url?: string }[]; h265?: { master_url?: string }[] };
  livePhoto?: boolean;
}

export function parseInitialStateFromScript(html?: string): InitialState | null {
  if (html) {
    const prefix = 'window.__INITIAL_STATE__ = ';
    const prefixIdx = html.indexOf(prefix);
    if (prefixIdx === -1) {
      // Try with 'window.__INITIAL_STATE__='
      const altPrefix = 'window.__INITIAL_STATE__=';
      const altIdx = html.indexOf(altPrefix);
      if (altIdx === -1) return null;
      const json = extractJsonObject(html, altIdx + altPrefix.length);
      if (!json) return null;
      return parseJsonSafe(json);
    }

    const json = extractJsonObject(html, prefixIdx + prefix.length);
    if (!json) return null;
    return parseJsonSafe(json);
  }
  if (typeof window !== 'undefined' && window.__INITIAL_STATE__) {
    return window.__INITIAL_STATE__;
  }
  return null;
}

/**
 * Extract a JSON object from the HTML starting at the given position.
 * Uses brace counting to handle nested objects correctly.
 * Returns the raw JSON string (without any cleaning).
 */
function extractJsonObject(html: string, startPos: number): string | null {
  // Skip whitespace to find the opening brace
  let i = startPos;
  while (i < html.length && /\s/.test(html[i])) i++;
  if (i >= html.length || html[i] !== '{') return null;

  // Count braces to find the matching closing brace
  let depth = 0;
  let inString = false;
  let escape = false;
  for (; i < html.length; i++) {
    const ch = html[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return html.substring(startPos, i + 1).trim();
      }
    }
  }
  return null;
}

/**
 * Safely parse the JSON string, replacing JavaScript-specific values
 * like `undefined` and `void 0` with `null`.
 */
function parseJsonSafe(json: string): InitialState | null {
  try {
    const cleaned = json
      .replace(/:undefined\b/g, ':null')
      .replace(/:void\s*0\b/g, ':null');
    return JSON.parse(cleaned) as InitialState;
  } catch {
    return null;
  }
}

export function getListNotesFromState(state: InitialState | null): RawNote[] {
  if (!state?.user?.notes?.length) return [];
  const tabIndex = state.user.activeTab?.index ?? 0;
  return state.user.notes[tabIndex] ?? state.user.notes[0] ?? [];
}

export function hasMoreNotes(state: InitialState | null): boolean {
  if (!state?.user?.noteQueries?.length) return true;
  const tabIndex = state.user.activeTab?.index ?? 0;
  return state.user.noteQueries[tabIndex]?.hasMore ?? true;
}

function mapNoteType(rawType?: string): NoteType {
  return rawType === 'video' ? 'video' : 'page';
}

function buildDetailUrl(noteId: string, xsecToken: string, userId?: string): string {
  if (userId) {
    return `https://www.xiaohongshu.com/user/profile/${userId}/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}&xsec_source=pc_user`;
  }
  return `https://www.xiaohongshu.com/explore/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}&xsec_source=pc_feed`;
}

export function rawNoteToItem(raw: RawNote, userId?: string, index = 0): NoteItem | null {
  const card = raw.noteCard;
  const noteId = card?.noteId ?? raw.id;
  if (!noteId) return null;
  const xsecToken = raw.xsecToken ?? card?.xsecToken ?? '';
  const title = card?.displayTitle?.trim() || '无标题';
  return {
    noteId,
    type: mapNoteType(card?.type),
    title,
    detailUrl: xsecToken ? buildDetailUrl(noteId, xsecToken, userId) : `https://www.xiaohongshu.com/explore/${noteId}`,
    xsecToken,
    isPinned: card?.interactInfo?.sticky ?? false,
    likeCount: card?.interactInfo?.likedCount ?? '0',
    time: card?.time,
    index: raw.index ?? index,
    selected: true,
    status: 'collected',
  };
}

export function parseNoteFromDomElement(el: Element, index: number, userId?: string): NoteItem | null {
  const exploreLink = el.querySelector(SELECTORS.exploreLink) as HTMLAnchorElement | null;
  const coverLink = el.querySelector(SELECTORS.coverLink) as HTMLAnchorElement | null;
  const href = exploreLink?.getAttribute('href') ?? coverLink?.href ?? '';
  const noteId = extractNoteIdFromHref(href);
  if (!noteId) return null;

  const titleEl = el.querySelector(SELECTORS.titleSpan);
  const title = titleEl?.textContent?.trim() || '无标题';
  const isVideo = !!el.querySelector(SELECTORS.playIcon);
  const isPinned = !!el.querySelector(SELECTORS.topTag);
  const likeEl = el.querySelector(SELECTORS.likeCount);
  const detailUrl = coverLink?.href ?? `https://www.xiaohongshu.com/explore/${noteId}`;

  let xsecToken = '';
  try {
    const url = new URL(detailUrl);
    xsecToken = url.searchParams.get('xsec_token') ?? '';
  } catch {
    /* ignore */
  }

  return {
    noteId,
    type: isVideo ? 'video' : 'page',
    title,
    detailUrl,
    xsecToken,
    isPinned,
    likeCount: likeEl?.textContent?.trim() ?? '0',
    index: Number(el.getAttribute('data-index') ?? index),
    selected: true,
    status: 'collected',
  };
}

export function mergeNoteItems(existing: Map<string, NoteItem>, incoming: NoteItem[]): void {
  for (const item of incoming) {
    const prev = existing.get(item.noteId);
    if (!prev) {
      existing.set(item.noteId, item);
      continue;
    }
    existing.set(item.noteId, {
      ...prev,
      ...item,
      detailUrl: item.detailUrl || prev.detailUrl,
      xsecToken: item.xsecToken || prev.xsecToken,
      title: item.title !== '无标题' ? item.title : prev.title,
    });
  }
}

export function getBestImageUrl(img: ImageItem): string | null {
  if (img.urlDefault) return img.urlDefault;
  if (img.originUrl) return img.originUrl;
  if (img.originalUrl) return img.originalUrl;
  if (img.url) return img.url;
  const infoList = img.infoList ?? [];
  const dft = infoList.find((i) => i.imageScene === 'WB_DFT');
  if (dft?.url) return dft.url;
  return infoList[infoList.length - 1]?.url ?? null;
}

/**
 * Extract video URL from a parsed note detail, trying multiple strategies.
 *
 * XHS stores video URLs in various nested locations depending on the
 * codec, quality, and page version. FetchV solves this by intercepting
 * network requests; we replicate the logic by exhaustively searching
 * the parsed state object.
 */
export function extractVideoUrl(detail: RawNoteDetail): string | null {
  const video = detail.video;
  if (!video) return null;

  /* ---- Strategy 1: consumer.originVideoKey ---- */
  const consumer = video.consumer;
  if (consumer) {
    const key = (consumer.originVideoKey ?? consumer.origin_video_key) as string | undefined;
    if (key && typeof key === 'string') {
      // Try multiple CDN regions – the domain varies by user location
      for (const domain of VIDEO_CDN_DOMAINS) {
        const url = `https://${domain}/${key}`;
        if (looksLikeVideoUrl(url)) return url;
      }
      // Default fallback
      return `https://sns-video-bd.xhscdn.com/${key}`;
    }
  }

  /* ---- Strategy 2: media.stream.*[0].master_url / url / backup_urls ---- */
  const streams = video.media?.stream;
  if (streams) {
    // Try preferred codecs in order
    for (const codec of PREFERRED_CODECS) {
      const arr = streams[codec];
      if (!Array.isArray(arr) || arr.length === 0) continue;

      // 2a: master_url (usually m3u8, but sometimes direct mp4)
      const master = (arr[0] as RawStreamEntry).master_url;
      if (typeof master === 'string' && looksLikeVideoUrl(master)) return master;

      // 2b: direct url
      const direct = (arr[0] as RawStreamEntry).url;
      if (typeof direct === 'string' && looksLikeVideoUrl(direct)) return direct;

      // 2c: backup_urls
      const backups = (arr[0] as RawStreamEntry).backup_urls;
      if (Array.isArray(backups)) {
        for (const bu of backups) {
          if (typeof bu === 'string' && looksLikeVideoUrl(bu)) return bu;
        }
      }
    }
  }

  /* ---- Strategy 3: Recursive search for any video URL in the video object ---- */
  const found = findVideoUrlInObject(video);
  if (found) return found;

  return null;
}

/**
 * Recursively search an object tree for any string that looks like
 * a video URL (matching XHS CDN patterns).
 */
function findVideoUrlInObject(obj: unknown, depth = 0): string | null {
  if (depth > 12) return null;
  if (!obj || typeof obj !== 'object') return null;

  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findVideoUrlInObject(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  for (const [, value] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof value === 'string' && looksLikeVideoUrl(value)) {
      return value;
    }
    if (typeof value === 'object') {
      const found = findVideoUrlInObject(value, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

/** XHS video CDN domains (in order of preference). */
const VIDEO_CDN_DOMAINS = [
  'sns-video-qc.xhscdn.com',
  'sns-video-bd.xhscdn.com',
  'sns-video-hw.xhscdn.com',
  'sns-video-al.xhscdn.com',
];

/** Preferred video codecs to try (h264 is most common). */
const PREFERRED_CODECS = ['h264', 'h265', 'av1', 'h266', 'vp9'];

/** Video URL patterns used by XHS. */
const VIDEO_URL_PATTERNS = [
  /\.xhscdn\.com\//,
  /\.m3u8(\?|$)/,
  /\/stream\//,
  /\/notes?_pre_post\//,
];

function looksLikeVideoUrl(url: string): boolean {
  if (!url || url.length < 20) return false;
  if (!url.startsWith('http')) return false;
  return VIDEO_URL_PATTERNS.some((p) => p.test(url));
}

/**
 * Build a debug summary of the video object structure for error messages.
 * Limits output to avoid overwhelming the UI.
 */
export function debugVideoStructure(detail: RawNoteDetail): string {
  const video = detail.video;
  if (!video) return 'detail.video = undefined';

  const parts: string[] = [];

  // consumer keys
  if (video.consumer) {
    const keys = Object.keys(video.consumer).filter((k) => {
      const v = video.consumer![k];
      return typeof v === 'string' || typeof v === 'number';
    });
    if (keys.length) parts.push(`consumer: {${keys.join(', ')}}`);
  }

  // stream codecs
  const streams = video.media?.stream;
  if (streams) {
    const codecs = Object.keys(streams).filter((k) => Array.isArray(streams[k]) && streams[k].length > 0);
    if (codecs.length) {
      for (const c of codecs) {
        const entry = streams[c]?.[0] as RawStreamEntry | undefined;
        if (!entry) continue;
        const urlKeys = Object.keys(entry).filter((k) => {
          const v = entry[k];
          return typeof v === 'string' && v.startsWith('http');
        });
        const hasMaster = typeof entry.master_url === 'string' ? '✓' : '✗';
        const hasUrl = typeof entry.url === 'string' ? '✓' : '✗';
        const hasBackups = Array.isArray(entry.backup_urls) ? entry.backup_urls.length : 0;
        parts.push(`${c}: master_url=${hasMaster} url=${hasUrl} backups=${hasBackups} urlKeys=[${urlKeys.join(',')}]`);
      }
    }
  }

  // Top-level scalar keys
  const topKeys = Object.keys(video).filter((k) => k !== 'consumer' && k !== 'media');
  const scalarKeys = topKeys.filter((k) => {
    const v = video[k];
    return typeof v === 'string' || typeof v === 'number';
  });
  if (scalarKeys.length) parts.push(`top: {${scalarKeys.join(', ')}}`);

  return parts.length ? parts.join(' | ') : 'video object present but no recognised fields';
}

export function extractImageUrls(detail: RawNoteDetail): string[] {
  const list = detail.imageList ?? [];
  const urls: string[] = [];
  for (const img of list) {
    const url = getBestImageUrl(img);
    if (url) urls.push(url);
  }
  return urls;
}

/** Extract live photo video URLs from image list. */
export function extractLiveVideos(detail: RawNoteDetail): { index: number; url: string }[] {
  const list = detail.imageList ?? [];
  const results: { index: number; url: string }[] = [];
  for (let i = 0; i < list.length; i++) {
    const img = list[i];
    // Check for live photo stream
    if (img.livePhoto || img.stream) {
      const streams = img.stream;
      if (streams) {
        for (const codec of ['h264', 'h265', 'h266']) {
          const arr = (streams as any)[codec];
          if (Array.isArray(arr) && arr.length > 0 && typeof arr[0].master_url === 'string') {
            results.push({ index: i, url: arr[0].master_url });
            break;
          }
        }
      }
    }
  }
  return results;
}

export function parseNoteDetailFromState(
  state: InitialState | null,
  noteId: string
): RawNoteDetail | null {
  const map = state?.note?.noteDetailMap;
  if (!map) return null;
  return map[noteId]?.note ?? null;
}

export function extractUserIdFromUrl(url: string): string | null {
  const match = url.match(/\/user\/profile\/([a-f0-9]+)/i);
  return match ? match[1] : null;
}

export function isProfileNotesPage(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname;
  if (!/^\/user\/profile\/[a-f0-9]+$/i.test(path)) return false;
  const activeTab = document.querySelector(SELECTORS.activeTab);
  if (activeTab && !activeTab.textContent?.includes('笔记')) return false;
  return true;
}
