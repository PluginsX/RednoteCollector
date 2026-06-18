import './panel.css';
import { get, set } from 'idb-keyval';
import type { FilterType, NoteItem, DownloadConfig } from '../shared/types';
import { MAX_CONCURRENT_DOWNLOADS } from '../shared/types';
import { MessageType, isExtensionMessage } from '../shared/messaging';
import type { FetchNoteDateResult, GetAuthorNameResult } from '../shared/messaging';
import {
  downloadNote,
  verifyDirPermission,
  isFileSystemAccessSupported,
} from './downloader';
import { debugLog } from '../shared/debug-log';

const STORAGE_KEY_DIR = 'rednote-download-dir';
const STORAGE_KEY_CONFIG = 'rednote-download-config';

let items: NoteItem[] = [];
let filter: FilterType = 'all';
let filterExpanded = false;
let dateFrom = '';
let dateTo = '';
let collecting = false;
let downloading = false;
let tabId: number | undefined;
let rootDir: FileSystemDirectoryHandle | null = null;
let authorName: string | undefined;
const usedNames = new Set<string>();

const els = {
  btnStart: document.getElementById('btn-start') as HTMLButtonElement,
  btnStop: document.getElementById('btn-stop') as HTMLButtonElement,
  btnReset: document.getElementById('btn-reset') as HTMLButtonElement,
  startPosition: document.getElementById('start-position') as HTMLSelectElement,
  statVideo: document.getElementById('stat-video')!,
  statPage: document.getElementById('stat-page')!,
  filterType: document.getElementById('filter-type') as HTMLSelectElement,
  filterHeader: document.getElementById('filter-header')!,
  filterArrow: document.getElementById('filter-arrow')!,
  filterBody: document.getElementById('filter-body')!,
  dateFrom: document.getElementById('date-from') as HTMLInputElement,
  dateTo: document.getElementById('date-to') as HTMLInputElement,
  noteList: document.getElementById('note-list')!,
  emptyHint: document.getElementById('empty-hint')!,
  btnSelectAll: document.getElementById('btn-select-all') as HTMLButtonElement,
  btnDownloadSelected: document.getElementById('btn-download-selected') as HTMLButtonElement,
  btnPickDir: document.getElementById('btn-pick-dir') as HTMLButtonElement,
  dirName: document.getElementById('dir-name')!,
  cfgItemDir: document.getElementById('cfg-item-dir') as HTMLInputElement,
  statusBar: document.getElementById('status-bar')!,
  dragHandle: document.getElementById('drag-handle')!,
  btnCollapse: document.getElementById('btn-collapse') as HTMLButtonElement,
};

function setStatus(text: string, isError = false): void {
  els.statusBar.textContent = text;
  els.statusBar.classList.toggle('error', isError);
}

function getConfig(): DownloadConfig {
  return {
    createItemSubfolder: els.cfgItemDir.checked,
  };
}

function filteredItems(): NoteItem[] {
  let result = items;

  // Type filter
  if (filter !== 'all') {
    result = result.filter((i) => i.type === filter);
  }

  // Date range filter
  if (dateFrom) {
    const fromTs = new Date(dateFrom).getTime();
    result = result.filter((i) => i.time != null && i.time >= fromTs);
  }
  if (dateTo) {
    // Date input is yyyy-mm-dd, set to end of day
    const toTs = new Date(dateTo + 'T23:59:59').getTime();
    result = result.filter((i) => i.time != null && i.time <= toTs);
  }

  return result;
}

function updateStats(): void {
  const videoCount = items.filter((i) => i.type === 'video').length;
  const pageCount = items.filter((i) => i.type === 'page').length;
  els.statVideo.textContent = String(videoCount);
  els.statPage.textContent = String(pageCount);
}

function updateDownloadButton(): void {
  const hasDir = !!rootDir;
  const hasSelected = items.some((i) => i.selected);
  els.btnDownloadSelected.disabled = !hasDir || !hasSelected || downloading;
}

function renderList(): void {
  const list = filteredItems();
  els.emptyHint.classList.toggle('hidden', list.length > 0);
  els.noteList.innerHTML = '';

  list.forEach((item, idx) => {
    const tr = document.createElement('tr');
    const progressPct = item.progress ?? 0;
    tr.style.setProperty('--progress', `${progressPct}%`);
    if (item.status === 'done') {
      tr.classList.add('row-done');
    } else if (item.status === 'downloading') {
      tr.classList.add('row-downloading');
    } else if (item.status === 'error') {
      tr.classList.add('row-error');
    }
    const statusLabel =
      item.status === 'done'
        ? '<span class="status-done">已下载</span>'
        : item.status === 'error'
          ? `<span class="status-error" title="${escapeHtml(item.errorMessage ?? '')}">失败</span>`
          : item.status === 'downloading'
            ? '<span class="status-downloading">下载中</span>'
            : '';

    tr.innerHTML = `
      <td class="col-idx">${idx + 1}</td>
      <td class="col-type"><span class="type-badge ${item.type}">${item.type === 'video' ? '视频' : '图文'}</span></td>
      <td class="col-title" title="${escapeHtml(item.title)}"><a class="title-link" href="${escapeHtml(item.detailUrl)}" target="_blank" title="点击打开详情页">${escapeHtml(item.title)}</a> ${statusLabel}</td>
      <td class="col-time">${formatTime(item.time)}</td>
      <td class="col-check"><input type="checkbox" data-id="${item.noteId}" ${item.selected ? 'checked' : ''} /></td>
      <td class="col-action"><button class="btn sm btn-dl" data-id="${item.noteId}">下载</button></td>
    `;
    els.noteList.appendChild(tr);
  });

  els.noteList.querySelectorAll('input[type=checkbox]').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      const id = (e.target as HTMLInputElement).dataset.id!;
      const note = items.find((n) => n.noteId === id);
      if (note) note.selected = (e.target as HTMLInputElement).checked;
      updateDownloadButton();
    });
  });

  els.noteList.querySelectorAll('.btn-dl').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLButtonElement).dataset.id!;
      const note = items.find((n) => n.noteId === id);
      if (note) void downloadSingle(note, true);
    });
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(ts?: number): string {
  if (ts == null) return '未知';
  if (ts === -1) return '获取失败';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function setCollectingState(active: boolean): void {
  collecting = active;
  els.btnStart.disabled = active;
  els.btnStop.disabled = !active;
}

function initTabId(): void {
  // The content script injects the tab ID as a query parameter in the iframe URL.
  // This is the only reliable way to get the tab ID because the panel runs in an
  // extension iframe where sender.tab is undefined.
  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('tabId'));
  tabId = id > 0 ? id : undefined;
}

async function restoreDirHandle(): Promise<void> {
  const saved = await get<FileSystemDirectoryHandle>(STORAGE_KEY_DIR);
  if (!saved) return;
  const ok = await verifyDirPermission(saved);
  if (ok) {
    rootDir = saved;
    els.dirName.textContent = saved.name;
    updateDownloadButton();
  }
}

async function restoreConfig(): Promise<void> {
  const cfg = await get<DownloadConfig>(STORAGE_KEY_CONFIG);
  if (cfg) {
    els.cfgItemDir.checked = cfg.createItemSubfolder;
  }
}

async function saveConfig(): Promise<void> {
  await set(STORAGE_KEY_CONFIG, getConfig());
}

async function downloadSingle(item: NoteItem, manageGlobalFlag = true): Promise<void> {
  if (item.status === 'done') {
    if (manageGlobalFlag) setStatus(`已跳过（已下载）：${item.title}`);
    return;
  }
  if (!rootDir) {
    setStatus('请先选择下载目录', true);
    return;
  }
  const ok = await verifyDirPermission(rootDir);
  if (!ok) {
    setStatus('目录权限已失效，请重新选择', true);
    rootDir = null;
    els.dirName.textContent = '未选择';
    updateDownloadButton();
    return;
  }

  item.status = 'downloading';
  item.errorMessage = undefined;
  renderList();
  if (manageGlobalFlag) {
    downloading = true;
    updateDownloadButton();
  }

  try {
    await downloadNote(item, rootDir, getConfig(), usedNames, authorName, tabId, (progress) => {
      item.progress = progress;
      renderList();
    });
    item.status = 'done';
    if (manageGlobalFlag) setStatus(`已下载：${item.title}`);
  } catch (err) {
    item.status = 'error';
    item.errorMessage = err instanceof Error ? err.message : '下载失败';
    if (manageGlobalFlag) {
      setStatus(`下载失败：${item.title} - ${item.errorMessage}`, true);
    }
    throw err;
  } finally {
    if (manageGlobalFlag) {
      downloading = false;
      updateDownloadButton();
    }
    renderList();
  }
}

async function downloadSelected(): Promise<void> {
  const selected = items.filter((i) => i.selected);
  if (selected.length === 0) return;

  downloading = true;
  updateDownloadButton();
  let done = 0;
  let failed = 0;
  const queue = [...selected];

  async function worker(): Promise<void> {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      try {
        await downloadSingle(item, false);
        done += 1;
      } catch {
        failed += 1;
      }
      setStatus(`批量下载进度：${done + failed}/${selected.length}`);
    }
  }

  await Promise.all(Array.from({ length: MAX_CONCURRENT_DOWNLOADS }, () => worker()));
  downloading = false;
  updateDownloadButton();
  setStatus(`批量下载完成：成功 ${done}，失败 ${failed}`);
}

els.btnStart.addEventListener('click', async () => {
  setCollectingState(true);
  setStatus('正在收集作品...');
  const startPos = els.startPosition.value as 'top' | 'current';
  try {
    await chrome.runtime.sendMessage({ type: MessageType.COLLECT_START, tabId, payload: { startPosition: startPos } });
  } catch (err) {
    setCollectingState(false);
    setStatus(err instanceof Error ? err.message : '启动收集失败', true);
  }
});

els.btnStop.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: MessageType.COLLECT_STOP, tabId });
  setStatus('正在停止收集...');
});

// Filter toggle
els.filterHeader.addEventListener('click', () => {
  filterExpanded = !filterExpanded;
  els.filterBody.style.display = filterExpanded ? '' : 'none';
  els.filterArrow.classList.toggle('open', filterExpanded);
  els.filterArrow.textContent = filterExpanded ? '▼' : '▶';
});

els.filterType.addEventListener('change', () => {
  filter = els.filterType.value as FilterType;
  renderList();
  updateDownloadButton();
});

els.dateFrom.addEventListener('change', () => {
  dateFrom = els.dateFrom.value;
  renderList();
  updateDownloadButton();
});

els.dateTo.addEventListener('change', () => {
  dateTo = els.dateTo.value;
  renderList();
  updateDownloadButton();
});

els.btnReset.addEventListener('click', () => {
  items = [];
  usedNames.clear();
  filter = 'all';
  dateFrom = '';
  dateTo = '';
  els.filterType.value = 'all';
  els.dateFrom.value = '';
  els.dateTo.value = '';
  updateStats();
  renderList();
  updateDownloadButton();
  setStatus('已重置');
});

els.btnSelectAll.addEventListener('click', () => {
  const list = filteredItems();
  const allSelected = list.every((i) => i.selected);
  for (const item of list) item.selected = !allSelected;
  renderList();
  updateDownloadButton();
});

els.btnDownloadSelected.addEventListener('click', () => void downloadSelected());

els.btnPickDir.addEventListener('click', async () => {
  if (!isFileSystemAccessSupported()) {
    setStatus('当前浏览器不支持文件夹选择，请使用 Chrome 86+', true);
    return;
  }
  try {
    // #region agent log
    debugLog('panel.ts:btnPickDir', 'requesting picker popup', { inIframe: window !== window.top }, 'H1');
    // #endregion
    setStatus('正在打开目录选择窗口…');
    const res = (await chrome.runtime.sendMessage({ type: MessageType.OPEN_DIR_PICKER })) as {
      ok?: boolean;
      error?: string;
    };
    if (res?.error) {
      setStatus(res.error, true);
    } else {
      setStatus('请在弹出窗口中点击「选择文件夹」');
    }
  } catch (err) {
    setStatus(err instanceof Error ? err.message : '打开目录选择器失败', true);
  }
});

async function onDirectoryPicked(dirName: string): Promise<void> {
  const saved = await get<FileSystemDirectoryHandle>(STORAGE_KEY_DIR);
  if (!saved) {
    setStatus('目录句柄未保存，请重试', true);
    return;
  }
  const ok = await verifyDirPermission(saved);
  if (!ok) {
    setStatus('目录权限未授予，请重新选择', true);
    return;
  }
  rootDir = saved;
  els.dirName.textContent = dirName || saved.name;
  updateDownloadButton();
  setStatus(`已选择目录：${dirName || saved.name}`);
}

els.cfgItemDir.addEventListener('change', () => void saveConfig());

let collapsed = false;
els.btnCollapse.addEventListener('click', () => {
  collapsed = !collapsed;
  document.body.classList.toggle('collapsed', collapsed);
  els.btnCollapse.textContent = collapsed ? '+' : '−';
  window.parent.postMessage({ type: 'PANEL_COLLAPSE', collapsed }, '*');
});

// Drag handling: all mouse events are captured inside the iframe and
// forwarded to the parent page via postMessage. This avoids the problem
// where mouseup on the iframe is not received by the parent document.
// Panel-level dragging is now handled by the external floating panel header.
// The internal header no longer forwards drag events to the parent page.

chrome.runtime.onMessage.addListener((message) => {
  if (!isExtensionMessage(message)) return;

  if (message.type === MessageType.COLLECT_PROGRESS) {
    const payload = message.payload as { items: NoteItem[]; videoCount: number; pageCount: number };
    items = payload.items.map((i) => ({ ...i, selected: i.selected ?? true }));
    updateStats();
    renderList();
    updateDownloadButton();
    setStatus(`收集中：已发现 ${payload.items.length} 个作品`);
  }

  if (message.type === MessageType.COLLECT_DONE) {
    const payload = message.payload as { items: NoteItem[] };
    items = payload.items.map((i) => ({ ...i, selected: i.selected ?? true }));
    setCollectingState(false);
    updateStats();
    renderList();
    updateDownloadButton();
    setStatus(`收集完成：共 ${items.length} 个作品，正在获取日期...`);
    startDateFetching();
  }

  if (message.type === MessageType.DIRECTORY_PICKED) {
    const payload = message.payload as { dirName: string };
    // #region agent log
    debugLog('panel.ts:DIRECTORY_PICKED', 'directory picked received', payload, 'H1');
    // #endregion
    void onDirectoryPicked(payload.dirName);
  }
});

// Date fetching with concurrency-controlled queue
let dateFetchQueue: string[] = [];
let dateFetchConcurrency = 2;
let dateFetchActive = 0;
let dateFetchTotal = 0;
let dateFetchDone = 0;

function startDateFetching(): void {
  const needsDate = items.filter((i) => i.time == null);
  if (needsDate.length === 0) {
    setStatus(`收集完成：共 ${items.length} 个作品`);
    return;
  }
  dateFetchQueue = needsDate.map((i) => i.noteId);
  dateFetchTotal = dateFetchQueue.length;
  dateFetchDone = 0;
  dateFetchActive = 0;
  fetchNextDates();
}

function fetchNextDates(): void {
  while (dateFetchActive < dateFetchConcurrency && dateFetchQueue.length > 0) {
    const noteId = dateFetchQueue.shift()!;
    dateFetchActive++;
    fetchDateFor(noteId);
  }
}

async function fetchDateFor(noteId: string): Promise<void> {
  try {
    const item = items.find((i) => i.noteId === noteId);
    if (!item) {
      dateFetchActive--;
      dateFetchDone++;
      fetchNextDates();
      return;
    }
    const result = (await chrome.runtime.sendMessage({
      type: MessageType.FETCH_NOTE_DATE,
      payload: { noteId, detailUrl: item.detailUrl },
      tabId,
    })) as FetchNoteDateResult | undefined;

    if (result?.time != null) {
      item.time = result.time;
    } else {
      item.time = -1; // 获取失败
    }
  } catch {
    item.time = -1; // 获取失败
  }

  dateFetchActive--;
  dateFetchDone++;
  renderList();

  if (dateFetchDone >= dateFetchTotal) {
    setStatus(`收集完成：共 ${items.length} 个作品`);
  } else {
    setStatus(`收集完成：共 ${items.length} 个作品，日期获取中 ${dateFetchDone}/${dateFetchTotal}...`);
    fetchNextDates();
  }
}

async function fetchAuthorName(): Promise<void> {
  try {
    const result = (await chrome.runtime.sendMessage({
      type: MessageType.GET_AUTHOR_NAME,
      tabId,
    })) as GetAuthorNameResult | undefined;
    authorName = result?.authorName;
  } catch {
    authorName = undefined;
  }
}

void (async () => {
  initTabId();
  await restoreDirHandle();
  await restoreConfig();
  await fetchAuthorName();
  if (!isFileSystemAccessSupported()) {
    setStatus('提示：请使用支持文件夹 API 的 Chrome 浏览器');
  }
  renderList();
  updateDownloadButton();
})();
