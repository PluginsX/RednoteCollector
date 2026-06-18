import { FloatingPanel } from './floating-panel';
import { NoteCollector, refreshDetailUrlFromDom } from './collector';
import { fetchNoteDetail } from './detail-fetcher';
import { MessageType, isExtensionMessage } from '../shared/messaging';
import type { FetchNoteDetailPayload, FetchNoteDatePayload, RefreshDetailUrlPayload } from '../shared/messaging';
import { isProfileNotesPage } from '../shared/state-parser';
import { SELECTORS } from '../shared/selectors';
import { debugLog } from '../shared/debug-log';

const PANEL_ID = 'rednote-collector-panel-host';

let collector: NoteCollector | null = null;
let panel: FloatingPanel | null = null;

async function injectPanel(): Promise<void> {
  if (document.getElementById(PANEL_ID)) return;

  // Get our own tab ID from the background. Content scripts run IN a tab,
  // so sender.tab.id is always set. This is the only reliable way to get
  // the tab ID and pass it to the panel iframe.
  let tabId = 0;
  try {
    const res = (await chrome.runtime.sendMessage({ type: MessageType.GET_TAB_ID })) as {
      tabId?: number;
    };
    tabId = res?.tabId ?? 0;
  } catch {
    tabId = 0;
  }

  panel = new FloatingPanel({
    id: PANEL_ID,
    title: 'RednoteCollector',
    iframeSrc: chrome.runtime.getURL('panel/panel.html') + `?tabId=${tabId}`,
  });

  const iframe = panel.element.querySelector('iframe') as HTMLIFrameElement;

  window.addEventListener('message', (event) => {
    if (event.source !== iframe.contentWindow) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;

    // Legacy drag messages from panel are ignored: dragging is now handled
    // by the external floating panel header.
    if (data.type === 'PANEL_DRAG_START' || data.type === 'PANEL_DRAG_MOVE' || data.type === 'PANEL_DRAG_END') {
      return;
    }

    if (data.type === 'PANEL_COLLAPSE') {
      const collapsed = !!data.collapsed;
      if (collapsed) {
        // Save current size before collapsing so we can restore it later.
        const rect = panel.element.getBoundingClientRect();
        panel.element.dataset.prevWidth = String(rect.width);
        panel.element.dataset.prevHeight = String(rect.height);
        panel.element.style.width = '48px';
        panel.element.style.height = '48px';
        panel.element.style.minWidth = '48px';
        panel.element.style.minHeight = '48px';
      } else {
        const prevWidth = panel.element.dataset.prevWidth;
        const prevHeight = panel.element.dataset.prevHeight;
        panel.element.style.width = prevWidth ? `${prevWidth}px` : `${380}px`;
        panel.element.style.height = prevHeight ? `${prevHeight}px` : 'calc(100vh - 100px)';
        panel.element.style.minWidth = '';
        panel.element.style.minHeight = '';
      }
    }
  });
}

function init(): void {
  if (!isProfileNotesPage()) {
    const observer = new MutationObserver(() => {
      if (isProfileNotesPage()) {
        injectPanel().catch(console.error);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return;
  }
  injectPanel().catch(console.error);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isExtensionMessage(message)) return false;

  switch (message.type) {
    case MessageType.COLLECT_START: {
      if (!collector) collector = new NoteCollector();
      if (!collector.isRunning()) {
        const payload = message.payload as { startPosition?: 'top' | 'current' } | undefined;
        collector.start(payload?.startPosition ?? 'top').catch(console.error);
      }
      sendResponse({ ok: true });
      return true;
    }
    case MessageType.COLLECT_STOP: {
      collector?.stop();
      sendResponse({ ok: true });
      return true;
    }
    case MessageType.FETCH_NOTE_DETAIL: {
      const payload = message.payload as FetchNoteDetailPayload & { listType?: 'video' | 'page' };
      const el = document.querySelector(`a[href*="${payload.noteId}"]`)?.closest(SELECTORS.noteItem);
      const isVideo = !!el?.querySelector(SELECTORS.playIcon);
      const listType = payload.listType ?? (isVideo ? 'video' : 'page');

      fetchNoteDetail(payload.noteId, payload.detailUrl, listType)
        .then(async (result) => {
          if (result.error) {
            const freshUrl = refreshDetailUrlFromDom(payload.noteId);
            if (freshUrl && freshUrl !== payload.detailUrl) {
              const retry = await fetchNoteDetail(payload.noteId, freshUrl, result.type);
              sendResponse(retry);
              return;
            }
          }
          sendResponse(result);
        })
        .catch((err) => {
          sendResponse({
            noteId: payload.noteId,
            type: 'page',
            title: '',
            desc: '',
            images: [],
            error: err instanceof Error ? err.message : '请求失败',
          });
        });
      return true;
    }
    case MessageType.REFRESH_DETAIL_URL: {
      const payload = message.payload as RefreshDetailUrlPayload;
      const detailUrl = refreshDetailUrlFromDom(payload.noteId);
      sendResponse({ noteId: payload.noteId, detailUrl: detailUrl ?? undefined });
      return true;
    }
    case MessageType.GET_AUTHOR_NAME: {
      const authorName = extractAuthorNameFromPage();
      sendResponse({ authorName });
      return true;
    }
    case MessageType.FETCH_NOTE_DATE: {
      const payload = message.payload as FetchNoteDatePayload;
      fetchNoteDateInCurrentTab(payload.detailUrl)
        .then((time) => {
          if (time != null) {
            sendResponse({ noteId: payload.noteId, time });
          } else {
            sendResponse({ noteId: payload.noteId, error: '未找到发布日期' });
          }
        })
        .catch((err) => {
          sendResponse({ noteId: payload.noteId, error: err instanceof Error ? err.message : '读取日期失败' });
        });
      return true;
    }
    default:
      return false;
  }
});

function extractAuthorNameFromPage(): string | undefined {
  const selectors = [
    '.user-page .user-nickname',
    '.user-page .username',
    '.user-page .name',
    '.user-page .nickname',
    '.user-info .nickname',
    '.user-info .username',
    '[class*="user-nickname"]',
    '[class*="UserName"]',
    '[class*="username"]',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    const text = el?.textContent?.trim();
    if (text && text.length > 0 && text.length < 100) return text;
  }

  // Fallback: try to get from document title
  const title = document.title;
  const m = title.match(/^(.+?)\s*[-|]/);
  if (m) {
    const name = m[1].trim();
    if (name && name.length < 50) return name;
  }

  return undefined;
}

function parseDateText(text: string): number | null {
  const s = text.trim();
  if (!s) return null;

  const now = new Date();

  // Strip known prefixes: "编辑于 ", "发布于 "
  let cleaned = s.replace(/^(?:编辑于|发布于)\s*/, '');

  // --- Absolute date formats ---

  // yyyy-MM-dd or yyyy/MM/dd (e.g. "2024-04-12")
  let m = cleaned.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    return new Date(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T00:00:00`).getTime();
  }

  // yyyy年MM月dd日
  m = cleaned.match(/(\d{4})年(\d{1,2})月(\d{1,2})日?/);
  if (m) {
    return new Date(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T00:00:00`).getTime();
  }

  // --- Relative time: "刚刚" ---
  if (/^刚刚/.test(cleaned)) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }

  // --- Relative time: "X分钟前" ---
  m = cleaned.match(/^(\d+)\s*分钟前/);
  if (m) {
    const d = new Date(now.getTime() - parseInt(m[1], 10) * 60 * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  // --- Relative time: "X小时前" ---
  m = cleaned.match(/^(\d+)\s*小时前/);
  if (m) {
    const d = new Date(now.getTime() - parseInt(m[1], 10) * 3600 * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  // --- Relative time: "X天前" ---
  m = cleaned.match(/^(\d+)\s*天前/);
  if (m) {
    const d = new Date(now.getTime() - parseInt(m[1], 10) * 86400 * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  // --- "昨天 HH:MM" or "昨天 HH:MM:ss" ---
  m = cleaned.match(/^昨天\s*(\d{1,2}):(\d{2})/);
  if (m) {
    const d = new Date(now.getTime() - 86400 * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  // --- "昨天" alone ---
  if (/^昨天/.test(cleaned)) {
    const d = new Date(now.getTime() - 86400 * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  // --- "前天" ---
  if (/^前天/.test(cleaned)) {
    const d = new Date(now.getTime() - 2 * 86400 * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  // --- MM-DD (no year, with optional surrounding text like "06-09 河北") ---
  m = cleaned.match(/(\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const month = parseInt(m[1], 10);
    const day = parseInt(m[2], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const year = now.getFullYear();
      const date = new Date(year, month - 1, day);
      if (date > now) {
        date.setFullYear(year - 1);
      }
      return date.getTime();
    }
  }

  // --- Unix timestamp (milliseconds) ---
  const ts = Number(s);
  if (!Number.isNaN(ts) && ts > 1_000_000_000_000) {
    return ts;
  }
  if (!Number.isNaN(ts) && ts > 1_000_000_000) {
    return ts * 1000;
  }

  return null;
}

function extractDateFromDocument(doc: Document): number | null {
  const el = doc.querySelector('span.date');
  if (el?.textContent) {
    const time = parseDateText(el.textContent);
    if (time != null) return time;
  }

  const fallback = doc.querySelector('[class*="date"]');
  if (fallback?.textContent) {
    const time = parseDateText(fallback.textContent);
    if (time != null) return time;
  }

  return null;
}

async function fetchNoteDateInCurrentTab(detailUrl: string): Promise<number | null> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText =
      'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1;border:none;';
    iframe.src = detailUrl;

    let resolved = false;
    const cleanup = () => {
      if (!resolved) {
        resolved = true;
        iframe.remove();
      }
    };

    const tryRead = () => {
      try {
        const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
        if (doc?.readyState === 'complete' || doc?.readyState === 'interactive') {
          const time = extractDateFromDocument(doc);
          if (time != null) {
            cleanup();
            resolve(time);
            return true;
          }
        }
      } catch {
        // cross-origin or not ready
      }
      return false;
    };

    iframe.addEventListener('load', () => {
      // Give the page scripts a moment to render the date
      setTimeout(() => {
        if (tryRead()) return;
        setTimeout(() => {
          tryRead();
          cleanup();
          resolve(null);
        }, 2000);
      }, 1500);
    });

    // Overall timeout
    setTimeout(() => {
      cleanup();
      resolve(null);
    }, 20_000);

    document.body.appendChild(iframe);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
