import type { CollectProgressPayload, NoteItem } from '../shared/types';
import {
  MAX_COLLECT_ITEMS,
  SCROLL_WAIT_MS,
  STALE_SCROLL_ROUNDS,
} from '../shared/types';
import { SELECTORS } from '../shared/selectors';
import {
  parseInitialStateFromScript,
  getListNotesFromState,
  hasMoreNotes,
  rawNoteToItem,
  parseNoteFromDomElement,
  mergeNoteItems,
  extractUserIdFromUrl,
} from '../shared/state-parser';
import { MessageType } from '../shared/messaging';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isLoading(): boolean {
  return !!document.querySelector(SELECTORS.feedsLoading);
}

function getScrollContainer(): HTMLElement {
  return (
    (document.querySelector(SELECTORS.userPage) as HTMLElement) ??
    document.documentElement
  );
}

function collectFromState(userId: string | null): NoteItem[] {
  const state = parseInitialStateFromScript();
  const rawNotes = getListNotesFromState(state);
  return rawNotes
    .map((raw, i) => rawNoteToItem(raw, userId ?? undefined, i))
    .filter((n): n is NoteItem => n !== null);
}

function collectFromDom(): NoteItem[] {
  const userId = extractUserIdFromUrl(window.location.href);
  const elements = document.querySelectorAll(SELECTORS.noteItem);
  const items: NoteItem[] = [];
  elements.forEach((el, i) => {
    const item = parseNoteFromDomElement(el, i, userId ?? undefined);
    if (item) items.push(item);
  });
  return items;
}

function currentSnapshot(userId: string | null): NoteItem[] {
  const map = new Map<string, NoteItem>();
  mergeNoteItems(map, collectFromState(userId));
  mergeNoteItems(map, collectFromDom());
  return Array.from(map.values()).sort((a, b) => a.index - b.index);
}

function toProgressPayload(items: NoteItem[]): CollectProgressPayload {
  const videoCount = items.filter((i) => i.type === 'video').length;
  const pageCount = items.filter((i) => i.type === 'page').length;
  return {
    scanned: items.length,
    videoCount,
    pageCount,
    items,
  };
}

function sendProgress(items: NoteItem[]): void {
  chrome.runtime.sendMessage({
    type: MessageType.COLLECT_PROGRESS,
    payload: toProgressPayload(items),
  });
}

function sendDone(items: NoteItem[]): void {
  chrome.runtime.sendMessage({
    type: MessageType.COLLECT_DONE,
    payload: { items },
  });
}

export class NoteCollector {
  private running = false;
  private stopRequested = false;
  private userId: string | null;
  // Accumulated items that persist across scroll rounds.
  // Without this, items that leave the DOM or __INITIAL_STATE__ during
  // virtual scrolling would be lost on the next snapshot() call.
  private accumulated = new Map<string, NoteItem>();

  constructor() {
    this.userId = extractUserIdFromUrl(window.location.href);
  }

  isRunning(): boolean {
    return this.running;
  }

  stop(): void {
    this.stopRequested = true;
  }

  private snapshot(): NoteItem[] {
    // Merge the current page state + DOM into the accumulated map so that
    // items discovered in earlier scroll positions are never lost.
    const current = currentSnapshot(this.userId);
    mergeNoteItems(this.accumulated, current);
    return Array.from(this.accumulated.values()).sort((a, b) => a.index - b.index);
  }

  async start(startPosition: 'top' | 'current' = 'top'): Promise<NoteItem[]> {
    if (this.running) return this.snapshot();
    this.running = true;
    this.stopRequested = false;
    this.accumulated.clear();

    let items = this.snapshot();
    sendProgress(items);

    // If starting from top, scroll to page top first
    if (startPosition === 'top') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      const container = getScrollContainer();
      if (container !== document.documentElement) {
        container.scrollTop = 0;
      }
      await sleep(500);
      items = this.snapshot();
      sendProgress(items);
    }

    let staleRounds = 0;
    let scrollStuckRounds = 0;
    let prevCount = items.length;
    const container = getScrollContainer();
    let lastScrollHeight = container.scrollHeight;

    while (!this.stopRequested && items.length < MAX_COLLECT_ITEMS) {
      const beforeScrollHeight = container.scrollHeight;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      container.scrollTop = container.scrollHeight;
      await sleep(SCROLL_WAIT_MS);

      items = this.snapshot();
      sendProgress(items);

      if (items.length >= MAX_COLLECT_ITEMS) break;

      const state = parseInitialStateFromScript();
      const more = hasMoreNotes(state);
      const loading = isLoading();
      const afterScrollHeight = container.scrollHeight;

      if (items.length === prevCount) {
        staleRounds += 1;
      } else {
        staleRounds = 0;
        prevCount = items.length;
      }

      if (afterScrollHeight === beforeScrollHeight || afterScrollHeight === lastScrollHeight) {
        scrollStuckRounds += 1;
      } else {
        scrollStuckRounds = 0;
        lastScrollHeight = afterScrollHeight;
      }

      // Stop if we repeatedly see no new items and the page height is stable
      if ((staleRounds >= STALE_SCROLL_ROUNDS && !loading && !more) || scrollStuckRounds >= 2) {
        break;
      }
    }

    this.running = false;
    sendDone(items);
    return items;
  }
}

export function refreshDetailUrlFromDom(noteId: string): string | null {
  const elements = document.querySelectorAll(SELECTORS.noteItem);
  for (const el of elements) {
    const explore = el.querySelector(SELECTORS.exploreLink) as HTMLAnchorElement | null;
    const cover = el.querySelector(SELECTORS.coverLink) as HTMLAnchorElement | null;
    const href = explore?.href ?? cover?.href ?? '';
    if (href.includes(noteId)) {
      return cover?.href ?? href;
    }
  }
  return null;
}
