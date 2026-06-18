import { MessageType, isExtensionMessage } from '../shared/messaging';
import type {
  FetchVideoViaTabPayload,
  FetchVideoViaTabResult,
} from '../shared/messaging';
import { debugLog } from '../shared/debug-log';

/**
 * Extract the video URL from a detail page by opening it in a background tab,
 * waiting for the page (and its JavaScript) to fully load, then reading
 * window.__INITIAL_STATE__ and performance resource entries.
 *
 * This is necessary because the video stream URL is loaded via AJAX after
 * the initial HTML is served – a plain fetch() will never see it.
 * Tools like FetchV / 4saved / cat-catch use the same principle (intercepting
 * network requests after the page loads).
 */
async function fetchVideoUrlViaTab(
  noteId: string,
  detailUrl: string
): Promise<FetchVideoViaTabResult> {
  let tabId: number | undefined;

  try {
    // 1. Create a background tab (not visible to the user)
    const tab = await chrome.tabs.create({ url: detailUrl, active: false });
    tabId = tab.id;
    if (!tabId) throw new Error('无法创建标签页');

    // 2. Wait for the page to finish loading
    await waitForTabLoad(tabId);

    // 3. Wait extra time for JavaScript to fetch video stream data
    //    The XHS player makes an AJAX call to get the video URL after the
    //    initial page render. We poll until we find it or timeout.
    const videoUrl = await pollForVideoUrl(tabId, noteId);
    if (videoUrl) {
      return { noteId, videoUrl };
    }

    return { noteId, error: 'Tab方式：页面加载后仍未找到视频地址' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tab方式提取失败';
    return { noteId, error: message };
  } finally {
    // 4. Always close the background tab
    if (tabId !== undefined) {
      chrome.tabs.remove(tabId).catch(() => {});
    }
  }
}

/** Wait for a tab to reach 'complete' status. */
function waitForTabLoad(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('Tab加载超时'));
    }, 30_000);

    const listener = (updatedTabId: number, info: chrome.tabs.TabChangeInfo) => {
      if (updatedTabId === tabId && info.status === 'complete') {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

/**
 * Poll the background tab for the video URL.
 * We try multiple times with delays because the XHS player may take a
 * few seconds to fetch the video stream data after the page loads.
 */
async function pollForVideoUrl(tabId: number, noteId: string): Promise<string | null> {
  const MAX_ATTEMPTS = 6;
  const INTERVAL_MS = 1500;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, INTERVAL_MS));
    }
    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId },
        func: extractVideoUrlFromPage,
        args: [noteId],
        world: 'MAIN', // Run in the page's main world to access window.__INITIAL_STATE__
      });
      const url = result?.[0]?.result as string | undefined;
      if (url) return url;
    } catch {
      // Tab may have been closed or navigated – stop polling
      return null;
    }
  }
  return null;
}

/**
 * Injected into the detail page to extract the video URL.
 * This runs in the MAIN world so it has access to window.__INITIAL_STATE__.
 *
 * Strategies (in order):
 * 1. Parse window.__INITIAL_STATE__ for consumer.originVideoKey
 * 2. Parse media.stream.* for master_url / url / backup_urls
 * 3. Recursively search the video object for any CDN URL
 * 4. Check performance.getEntriesByType('resource') for video CDN requests
 */
function extractVideoUrlFromPage(noteId: string): string | null {
  const state = (window as any).__INITIAL_STATE__;
  if (!state?.note?.noteDetailMap) return null;

  // Find the note detail (detail page has exactly one note)
  const entries = Object.entries(state.note.noteDetailMap) as [string, any][];
  const noteIdFromState = entries[0]?.[0];
  const note = entries[0]?.[1]?.note;
  if (!note) return null;

  // If the detail page has a different noteId than expected, still try to extract
  const video = note.video;
  if (!video) return null;

  // Strategy 1: consumer.originVideoKey
  const key = video.consumer?.originVideoKey ?? video.consumer?.origin_video_key;
  if (key && typeof key === 'string') {
    return 'https://sns-video-bd.xhscdn.com/' + key;
  }

  // Strategy 2: media.stream.*
  const streams = video.media?.stream;
  if (streams) {
    for (const codec of ['h264', 'h265', 'av1', 'h266', 'vp9']) {
      const arr = streams[codec];
      if (!Array.isArray(arr) || arr.length === 0) continue;
      const entry = arr[0];
      if (typeof entry.master_url === 'string') return entry.master_url;
      if (typeof entry.url === 'string') return entry.url;
      if (Array.isArray(entry.backup_urls) && entry.backup_urls.length > 0) {
        return entry.backup_urls[0];
      }
    }
  }

  // Strategy 3: Recursive search in video object for any CDN URL
  const found = findUrlInObject(video, 0);
  if (found) return found;

  // Strategy 4: Check performance resource entries for video CDN requests
  try {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    for (const r of resources) {
      const url = r.name;
      if (
        url.includes('.xhscdn.com/') &&
        (url.includes('.mp4') || url.includes('.m3u8') || url.includes('/stream/'))
      ) {
        return url;
      }
    }
  } catch {
    /* performance API may not be available */
  }

  return null;

  function findUrlInObject(obj: any, depth: number): string | null {
    if (depth > 10 || !obj || typeof obj !== 'object') return null;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        const f = findUrlInObject(item, depth + 1);
        if (f) return f;
      }
      return null;
    }
    for (const [, value] of Object.entries(obj)) {
      if (typeof value === 'string' && value.startsWith('http') && value.includes('.xhscdn.com/')) {
        return value;
      }
      if (typeof value === 'object') {
        const f = findUrlInObject(value, depth + 1);
        if (f) return f;
      }
    }
    return null;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!isExtensionMessage(message)) return false;

  const tabId = message.tabId ?? sender.tab?.id;

  if (message.type === MessageType.COLLECT_START || message.type === MessageType.COLLECT_STOP) {
    if (!tabId) {
      sendResponse({ ok: false, error: '无法确定标签页' });
      return true;
    }
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      sendResponse(response ?? { ok: true });
    });
    return true;
  }

  if (message.type === MessageType.FETCH_NOTE_DETAIL || message.type === MessageType.REFRESH_DETAIL_URL || message.type === MessageType.FETCH_NOTE_DATE) {
    if (!tabId) {
      sendResponse({ error: '无法确定标签页' });
      return true;
    }
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
        return;
      }
      sendResponse(response);
    });
    return true;
  }

  if (message.type === MessageType.GET_AUTHOR_NAME) {
    if (!tabId) {
      sendResponse({ authorName: undefined });
      return true;
    }
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse({ authorName: undefined });
        return;
      }
      sendResponse(response ?? { authorName: undefined });
    });
    return true;
  }

  if (message.type === MessageType.OPEN_DIR_PICKER) {
    // #region agent log
    debugLog('service-worker.ts:OPEN_DIR_PICKER', 'opening picker popup', {}, 'H1');
    // #endregion
    chrome.windows.create(
      {
        url: chrome.runtime.getURL('picker/picker.html'),
        type: 'popup',
        width: 420,
        height: 220,
        focused: true,
      },
      () => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message });
          return;
        }
        sendResponse({ ok: true });
      }
    );
    return true;
  }

  if (message.type === MessageType.DIRECTORY_PICKED) {
    // #region agent log
    debugLog('service-worker.ts:DIRECTORY_PICKED', 'broadcasting directory picked', message.payload ?? {}, 'H1');
    // #endregion
    chrome.runtime.sendMessage(message).catch(() => {});
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === MessageType.GET_TAB_ID) {
    sendResponse({ tabId: sender.tab?.id ?? null });
    return true;
  }

  if (message.type === MessageType.FETCH_VIDEO_VIA_TAB) {
    const payload = message.payload as FetchVideoViaTabPayload;
    fetchVideoUrlViaTab(payload.noteId, payload.detailUrl)
      .then((result) => sendResponse(result))
      .catch((err) => {
        sendResponse({ noteId: payload.noteId, error: err instanceof Error ? err.message : '未知错误' });
      });
    return true;
  }

  return false;
});
