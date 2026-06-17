/**
 * Fetches note detail data using multiple strategies:
 * 1. Parse __INITIAL_STATE__ from the fetched HTML
 * 2. Call the XHS web API (/api/sns/web/v1/feed)
 * 3. Parse DOM elements from the fetched HTML
 */

import {
  parseInitialStateFromScript,
  parseNoteDetailFromState,
  extractVideoUrl,
  extractImageUrls,
  extractLiveVideos,
  debugVideoStructure,
} from '../shared/state-parser';
import type { NoteDetailResult, NoteType } from '../shared/types';
import { FETCH_TIMEOUT_MS } from '../shared/types';
import { MessageType } from '../shared/messaging';
import type { FetchVideoViaTabResult } from '../shared/messaging';

/* ------------------------------------------------------------------ */
/*  Shared helpers                                                     */
/* ------------------------------------------------------------------ */

function timeoutController(): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

/* ------------------------------------------------------------------ */
/*  Strategy 1: Fetch HTML & parse __INITIAL_STATE__                  */
/* ------------------------------------------------------------------ */

/** Extract common metadata fields from a RawNoteDetail-like object. */
interface DetailLike {
  title?: string;
  desc?: string;
  time?: number;
  ipLocation?: string;
  tagList?: { name?: string }[];
  interactInfo?: { likedCount?: string };
  user?: { nickname?: string };
}

function extractMetadata(detail: DetailLike) {
  return {
    title: detail.title?.trim() ?? '',
    desc: detail.desc?.trim() ?? '',
    likeCount: detail.interactInfo?.likedCount,
    time: detail.time,
    ipLocation: detail.ipLocation,
    tags: detail.tagList?.map((t) => t.name).filter((n): n is string => !!n),
    author: detail.user?.nickname,
  };
}

async function fetchDetailHtml(detailUrl: string): Promise<string> {
  const { signal, clear } = timeoutController();
  try {
    const res = await fetch(detailUrl, {
      credentials: 'include',
      signal,
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clear();
  }
}

function tryParseFromState(
  html: string,
  noteId: string,
  listType: NoteType
): NoteDetailResult | null {
  const state = parseInitialStateFromScript(html);
  const detail = parseNoteDetailFromState(state, noteId);
  if (!detail) return null;

  const type: NoteType = detail.type === 'video' ? 'video' : 'page';
  const meta = extractMetadata(detail);

  if (type === 'video') {
    let videoUrl = extractVideoUrl(detail);
    if (!videoUrl) {
      videoUrl = extractVideoUrlFromHtml(html);
    }
    if (!videoUrl) {
      const debug = debugVideoStructure(detail);
      return { noteId, type, ...meta, images: [], error: `未找到视频地址 [${debug}]` };
    }
    return { noteId, type, ...meta, images: [], videoUrl };
  }

  const images = extractImageUrls(detail);
  const liveVideos = extractLiveVideos(detail);
  if (images.length === 0) {
    return { noteId, type, ...meta, images: [], error: '未找到图片' };
  }
  return { noteId, type, ...meta, images, liveVideos: liveVideos.length > 0 ? liveVideos : undefined };
}

/* ------------------------------------------------------------------ */
/*  Strategy 2: XHS Web API                                           */
/* ------------------------------------------------------------------ */

interface ApiNoteDetail {
  noteId?: string;
  type?: string;
  title?: string;
  desc?: string;
  time?: number;
  ipLocation?: string;
  tagList?: { name?: string }[];
  interactInfo?: { likedCount?: string };
  user?: { nickname?: string };
  video?: {
    consumer?: { originVideoKey?: string; origin_video_key?: string };
    media?: { stream?: { h264?: { master_url?: string }[] } };
  };
  imageList?: { urlDefault?: string; url?: string; originUrl?: string; originalUrl?: string; infoList?: { url?: string; imageScene?: string }[] }[];
}

interface ApiResponse {
  code?: string | number;
  data?: {
    items?: { note_card?: ApiNoteDetail }[];
    noteDetailMap?: Record<string, { note?: ApiNoteDetail }>;
  };
  success?: boolean;
}

async function fetchViaApi(noteId: string, listType: NoteType): Promise<NoteDetailResult | null> {
  const { signal, clear } = timeoutController();
  try {
    const apiUrl = 'https://edith.xiaohongshu.com/api/sns/web/v1/feed';
    const body = JSON.stringify({
      source_note_id: noteId,
      image_scenes: ['CRD_WM_WEBP'],
      extra: { need_body_topic: '1' },
    });

    const res = await fetch(apiUrl, {
      method: 'POST',
      credentials: 'include',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body,
    });

    if (!res.ok) return null;

    const json: ApiResponse = await res.json();
    if (json.code !== '0' && json.code !== 0 && !json.success) return null;

    // Try to find the note detail from the response
    let detail: ApiNoteDetail | null = null;

    // New API format: data.items[].note_card
    if (json.data?.items?.length) {
      detail = json.data.items[0].note_card ?? null;
    }
    // Old API format: data.noteDetailMap
    if (!detail && json.data?.noteDetailMap) {
      const entry = json.data.noteDetailMap[noteId];
      detail = entry?.note ?? null;
    }

    if (!detail) return null;

    const type: NoteType = detail.type === 'video' ? 'video' : 'page';
    const meta = extractMetadata(detail);

    if (type === 'video') {
      const videoUrl = extractVideoUrl(detail as any);
      if (!videoUrl) {
        return { noteId, type, ...meta, images: [], error: 'API: 未找到视频地址' };
      }
      return { noteId, type, ...meta, images: [], videoUrl };
    }

    const images = extractImageUrls(detail as any);
    const liveVideos = extractLiveVideos(detail as any);
    if (images.length === 0) {
      return { noteId, type, ...meta, images: [], error: 'API: 未找到图片' };
    }
    return { noteId, type, ...meta, images, liveVideos: liveVideos.length > 0 ? liveVideos : undefined };
  } catch {
    return null;
  } finally {
    clear();
  }
}

/* ------------------------------------------------------------------ */
/*  Strategy 3: Parse DOM from fetched HTML                           */
/* ------------------------------------------------------------------ */

function tryParseFromDom(html: string, noteId: string, listType: NoteType): NoteDetailResult | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // Extract title
  const titleEl = doc.querySelector('#detail-title');
  const title = titleEl?.textContent?.trim() ?? '';

  // Extract description
  const descEl = doc.querySelector('#detail-desc .note-text');
  const desc = descEl?.textContent?.trim() ?? '';

  // Detect type: check for video element or swiper
  const hasVideo = !!doc.querySelector('video');
  const hasSwiper = !!doc.querySelector('.swiper-slide');

  if (hasVideo || listType === 'video') {
    // Video note - we can't get the actual video URL from DOM (it's blob:),
    // but we can try to find it from script tags or data attributes
    const videoUrl = extractVideoUrlFromHtml(html);
    if (!videoUrl) {
      return {
        noteId,
        type: 'video',
        title,
        desc,
        images: [],
        error: 'DOM: 视频使用blob URL，无法直接提取，请尝试API方式',
      };
    }
    return { noteId, type: 'video', title, desc, images: [], videoUrl };
  }

  if (hasSwiper) {
    // Image note - extract image URLs from swiper slides
    const images: string[] = [];
    const seen = new Set<string>();
    const slides = doc.querySelectorAll('.swiper-slide img[src]');
    slides.forEach((img) => {
      const src = (img as HTMLImageElement).getAttribute('src');
      if (src && !seen.has(src)) {
        seen.add(src);
        // Convert webp thumbnail URL to original quality URL
        images.push(toOriginalImageUrl(src));
      }
    });

    if (images.length === 0) {
      return { noteId, type: 'page', title, desc, images: [], error: 'DOM: 未找到图片' };
    }
    return { noteId, type: 'page', title, desc, images };
  }

  return null;
}

/**
 * Try to extract video URL from inline scripts in the HTML.
 * XHS sometimes embeds the video URL in JavaScript data.
 * Tries multiple CDN domains and URL patterns.
 */
function extractVideoUrlFromHtml(html: string): string | null {
  const CDN_DOMAINS = [
    'sns-video-qc.xhscdn.com',
    'sns-video-bd.xhscdn.com',
    'sns-video-hw.xhscdn.com',
    'sns-video-al.xhscdn.com',
  ];

  // Look for originVideoKey in the HTML and try all CDN domains
  const keyMatch = html.match(/originVideoKey["\s:]+["']([^"']+)["']/);
  const keyMatch2 = html.match(/origin_video_key["\s:]+["']([^"']+)["']/);
  const key = keyMatch?.[1] ?? keyMatch2?.[1];
  if (key) {
    for (const domain of CDN_DOMAINS) {
      const url = `https://${domain}/${key}`;
      if (looksLikeVideoUrl(url)) return url;
    }
    return `https://sns-video-bd.xhscdn.com/${key}`;
  }

  // Look for m3u8 URL (master playlist)
  const m3u8Match = html.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/);
  if (m3u8Match) return m3u8Match[1];

  // Look for master_url field
  const masterMatch = html.match(/master_url["\s:]+["'](https?:\/\/[^"']+)["']/);
  if (masterMatch) return masterMatch[1];

  // Look for any sns-video CDN URL (stream format)
  const streamMatch = html.match(/(https?:\/\/sns-video[^\s"'<>]+\.xhscdn\.com\/stream\/[^\s"'<>]+)/);
  if (streamMatch) return streamMatch[1];

  // Look for notes_pre_post video URLs
  const prePostMatch = html.match(/(https?:\/\/sns-video[^\s"'<>]+\.xhscdn\.com\/[^\s"'<>]*notes?_pre_post\/[^\s"'<>]+)/);
  if (prePostMatch) return prePostMatch[1];

  // Look for any xhscdn.com URL that looks like a video
  const anyCdnMatch = html.match(/(https?:\/\/[^\s"'<>]+\.xhscdn\.com\/[^\s"'<>]+\.(?:mp4|m3u8|ts)[^\s"'<>]*)/);
  if (anyCdnMatch) return anyCdnMatch[1];

  return null;
}

/** Check if a URL looks like a valid video URL. */
function looksLikeVideoUrl(url: string): boolean {
  if (!url || url.length < 20) return false;
  if (!url.startsWith('http')) return false;
  return /\.xhscdn\.com\/|\.m3u8|\/stream\//.test(url);
}

/**
 * Convert a webp thumbnail URL to the original quality image URL.
 * XHS image URLs have format like:
 * https://sns-webpic-qc.xhscdn.com/.../path!nd_dft_wlteh_webp_3
 * The original can be obtained by removing the ! suffix or changing it.
 */
function toOriginalImageUrl(url: string): string {
  // Remove the quality suffix (e.g., !nd_dft_wlteh_webp_3)
  const bangIndex = url.lastIndexOf('!');
  if (bangIndex > 0) {
    return url.substring(0, bangIndex);
  }
  return url;
}

/* ------------------------------------------------------------------ */
/*  Strategy 4: Open background tab to extract video URL               */
/* ------------------------------------------------------------------ */

/**
 * Ask the background service worker to open the detail page in a hidden
 * background tab, wait for JavaScript to fully load, and extract the
 * video URL from window.__INITIAL_STATE__ and performance resources.
 *
 * This is the most reliable method because:
 *   - FetchV / 4saved / cat-catch all use the same principle
 *   - The video stream URL is loaded via AJAX after the page render
 *   - A plain fetch() on the HTML will never see the video URL
 */
async function fetchVideoViaTab(
  noteId: string,
  detailUrl: string
): Promise<NoteDetailResult | null> {
  try {
    const result = (await chrome.runtime.sendMessage({
      type: MessageType.FETCH_VIDEO_VIA_TAB,
      payload: { noteId, detailUrl },
    })) as FetchVideoViaTabResult;

    if (result?.videoUrl) {
      return { noteId, type: 'video', title: '', desc: '', images: [], videoUrl: result.videoUrl };
    }
    return null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Main entry point                                                   */
/* ------------------------------------------------------------------ */

export async function fetchNoteDetail(
  noteId: string,
  detailUrl: string,
  listType: NoteType
): Promise<NoteDetailResult> {
  const makeError = (error: string): NoteDetailResult => ({
    noteId,
    type: listType,
    title: '',
    desc: '',
    images: [],
    error,
  });

  try {
    // Strategy 1: Fetch HTML and parse __INITIAL_STATE__
    const html = await fetchDetailHtml(detailUrl);

    const stateResult = tryParseFromState(html, noteId, listType);
    if (stateResult && !stateResult.error) {
      return stateResult;
    }

    // Strategy 2: Try XHS Web API
    const apiResult = await fetchViaApi(noteId, listType);
    if (apiResult && !apiResult.error) {
      return apiResult;
    }

    // Strategy 3: Parse DOM from the fetched HTML
    const domResult = tryParseFromDom(html, noteId, listType);
    if (domResult && !domResult.error) {
      return domResult;
    }

    // Strategy 4: For video notes, open a background tab to extract the
    // video URL from the fully-loaded page (including JS-rendered content).
    if (listType === 'video') {
      const tabResult = await fetchVideoViaTab(noteId, detailUrl);
      if (tabResult && !tabResult.error) {
        return tabResult;
      }
      // If tab result also has an error, use it as last resort
      if (tabResult) return tabResult;
    }

    // Return the best error we have
    if (stateResult) return stateResult;
    if (apiResult) return apiResult;
    if (domResult) return domResult;

    return makeError('无法解析笔记详情，请确认已登录且链接有效');
  } catch (err) {
    const message = err instanceof Error ? err.message : '获取详情失败';
    return makeError(message);
  }
}

// Re-export for use by content script
export { fetchDetailHtml };
