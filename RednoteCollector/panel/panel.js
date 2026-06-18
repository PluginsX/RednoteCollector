// node_modules/idb-keyval/dist/index.js
function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.oncomplete = request.onsuccess = () => resolve(request.result);
    request.onabort = request.onerror = () => reject(request.error);
  });
}
function createStore(dbName, storeName) {
  let dbp;
  const getDB = () => {
    if (dbp)
      return dbp;
    const request = indexedDB.open(dbName);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    dbp = promisifyRequest(request);
    dbp.then((db) => {
      db.onclose = () => dbp = void 0;
    }, () => {
    });
    return dbp;
  };
  return (txMode, callback) => getDB().then((db) => callback(db.transaction(storeName, txMode).objectStore(storeName)));
}
var defaultGetStoreFunc;
function defaultGetStore() {
  if (!defaultGetStoreFunc) {
    defaultGetStoreFunc = createStore("keyval-store", "keyval");
  }
  return defaultGetStoreFunc;
}
function get(key, customStore = defaultGetStore()) {
  return customStore("readonly", (store) => promisifyRequest(store.get(key)));
}
function set(key, value, customStore = defaultGetStore()) {
  return customStore("readwrite", (store) => {
    store.put(value, key);
    return promisifyRequest(store.transaction);
  });
}

// src/shared/types.ts
var MAX_CONCURRENT_DOWNLOADS = 2;

// src/shared/messaging.ts
var MessageType = {
  COLLECT_START: "COLLECT_START",
  COLLECT_STOP: "COLLECT_STOP",
  COLLECT_PROGRESS: "COLLECT_PROGRESS",
  COLLECT_DONE: "COLLECT_DONE",
  FETCH_NOTE_DETAIL: "FETCH_NOTE_DETAIL",
  NOTE_DETAIL_RESULT: "NOTE_DETAIL_RESULT",
  GET_TAB_ID: "GET_TAB_ID",
  TAB_ID_RESPONSE: "TAB_ID_RESPONSE",
  REFRESH_DETAIL_URL: "REFRESH_DETAIL_URL",
  OPEN_DIR_PICKER: "OPEN_DIR_PICKER",
  DIRECTORY_PICKED: "DIRECTORY_PICKED",
  FETCH_VIDEO_VIA_TAB: "FETCH_VIDEO_VIA_TAB",
  FETCH_NOTE_DATE: "FETCH_NOTE_DATE",
  GET_AUTHOR_NAME: "GET_AUTHOR_NAME"
};
function isExtensionMessage(msg) {
  return typeof msg === "object" && msg !== null && "type" in msg && typeof msg.type === "string";
}
async function fetchNoteDetail(noteId, detailUrl, tabId2, listType) {
  const response = await chrome.runtime.sendMessage({
    type: MessageType.FETCH_NOTE_DETAIL,
    payload: { noteId, detailUrl, listType },
    tabId: tabId2
  });
  if (!response) {
    return { noteId, type: "page", title: "", desc: "", images: [], error: "\u65E0\u54CD\u5E94" };
  }
  return response;
}

// src/shared/filename.ts
var INVALID_CHARS = /[\\/:*?"<>|]/g;
var MAX_FILENAME_LENGTH = 80;
function sanitizeFilename(name, maxLen = MAX_FILENAME_LENGTH) {
  const cleaned = name.replace(INVALID_CHARS, "_").replace(/\s+/g, " ").trim();
  if (!cleaned) return "untitled";
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen).trim();
}
function uniqueFilename(title, noteId, usedNames2) {
  let base = sanitizeFilename(title);
  if (!usedNames2.has(base)) {
    usedNames2.add(base);
    return base;
  }
  const suffix = noteId.slice(-6);
  const candidate = sanitizeFilename(`${base}_${suffix}`, MAX_FILENAME_LENGTH);
  usedNames2.add(candidate);
  return candidate;
}
function extensionFromUrl(url, fallback = "jpg") {
  try {
    const pathname = new URL(url).pathname;
    const match = pathname.match(/\.([a-z0-9]+)(?:!|$)/i);
    if (match) {
      const ext = match[1].toLowerCase();
      if (["jpg", "jpeg", "png", "webp", "gif", "mp4", "mov"].includes(ext)) {
        return ext === "jpeg" ? "jpg" : ext;
      }
    }
  } catch {
  }
  return fallback;
}
function extensionFromMime(mime, fallback = "jpg") {
  const map = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/quicktime": "mov"
  };
  return map[mime] ?? fallback;
}
function padIndex(n) {
  return String(n).padStart(3, "0");
}

// src/shared/m3u8-downloader.ts
function parseMasterPlaylist(text, baseUrl) {
  const streams = [];
  const lines = text.split("\n");
  let bandwidth = 0;
  let resolution;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      const bwMatch = line.match(/BANDWIDTH=(\d+)/);
      bandwidth = bwMatch ? parseInt(bwMatch[1], 10) : 0;
      const resMatch = line.match(/RESOLUTION=(\S+)/);
      resolution = resMatch ? resMatch[1] : void 0;
    } else if (line && !line.startsWith("#")) {
      streams.push({
        bandwidth,
        resolution,
        url: resolveUrl(baseUrl, line)
      });
      bandwidth = 0;
      resolution = void 0;
    }
  }
  streams.sort((a, b) => b.bandwidth - a.bandwidth);
  return streams;
}
function parseMediaPlaylist(text, baseUrl) {
  const segments = [];
  const lines = text.split("\n");
  let targetDuration = 10;
  let duration = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("#EXT-X-TARGETDURATION:")) {
      targetDuration = parseInt(line.split(":")[1], 10);
    } else if (line.startsWith("#EXTINF:")) {
      duration = parseFloat(line.split(":")[1].replace(",", ""));
    } else if (line && !line.startsWith("#")) {
      segments.push({
        duration,
        url: resolveUrl(baseUrl, line)
      });
      duration = 0;
    }
  }
  return { targetDuration, segments };
}
function resolveUrl(baseUrl, relative) {
  if (relative.startsWith("http://") || relative.startsWith("https://")) {
    return relative;
  }
  try {
    return new URL(relative, baseUrl).href;
  } catch {
    return relative;
  }
}
var MAX_CONCURRENT_SEGMENTS = 6;
var SEGMENT_RETRY = 3;
async function fetchArrayBuffer(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}
async function downloadSegments(segments, onProgress, signal) {
  const buffers = new Array(segments.length);
  let downloaded = 0;
  const total = segments.length;
  const startTime = Date.now();
  async function downloadOne(index) {
    const url = segments[index].url;
    let lastError = null;
    for (let attempt = 0; attempt < SEGMENT_RETRY; attempt++) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      try {
        buffers[index] = await fetchArrayBuffer(url, signal);
        downloaded += 1;
        if (onProgress) {
          const elapsed = (Date.now() - startTime) / 1e3;
          onProgress({
            downloaded,
            total,
            speed: elapsed > 0 ? downloaded / elapsed : 0
          });
        }
        return;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      }
    }
    throw lastError ?? new Error(`Failed to download segment ${index}`);
  }
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < segments.length) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const idx = nextIndex++;
      await downloadOne(idx);
    }
  }
  const workerCount = Math.min(MAX_CONCURRENT_SEGMENTS, segments.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  const totalSize = buffers.reduce((sum, buf) => sum + buf.byteLength, 0);
  const result = new Uint8Array(totalSize);
  let offset = 0;
  for (const buf of buffers) {
    result.set(new Uint8Array(buf), offset);
    offset += buf.byteLength;
  }
  return result.buffer;
}
var muxJsLoaded = false;
async function ensureMuxJs() {
  if (muxJsLoaded || typeof window !== "undefined" && window.muxjs) {
    muxJsLoaded = true;
    return;
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/mux.js@7.0.3/dist/mux.min.js";
    script.onload = () => {
      muxJsLoaded = true;
      resolve();
    };
    script.onerror = () => reject(new Error("Failed to load mux.js"));
    document.head.appendChild(script);
  });
}
async function remuxToMp4(tsData) {
  try {
    await ensureMuxJs();
    const mux = window.muxjs;
    if (!mux) {
      return new Blob([tsData], { type: "video/MP2T" });
    }
    const transmuxer = new mux.mp4.Transmuxer({ keepOriginalTimestamps: true });
    const mp4Chunks = [];
    transmuxer.on("data", (segment) => {
      if (segment.initSegment) {
        mp4Chunks.push(new Uint8Array(segment.initSegment));
      }
      mp4Chunks.push(new Uint8Array(segment.data));
    });
    transmuxer.push(new Uint8Array(tsData));
    transmuxer.flush();
    transmuxer.dispose();
    if (mp4Chunks.length === 0) {
      return new Blob([tsData], { type: "video/MP2T" });
    }
    return new Blob(mp4Chunks, { type: "video/mp4" });
  } catch {
    return new Blob([tsData], { type: "video/MP2T" });
  }
}
async function downloadM3u8AsMp4(m3u8Url, onProgress, signal) {
  const res = await fetch(m3u8Url, { signal });
  if (!res.ok) throw new Error(`Failed to fetch m3u8: HTTP ${res.status}`);
  const text = await res.text();
  const isMaster = text.includes("#EXT-X-STREAM-INF");
  let mediaPlaylistUrl;
  let mediaText;
  if (isMaster) {
    const streams = parseMasterPlaylist(text, m3u8Url);
    if (streams.length === 0) throw new Error("No streams found in master playlist");
    mediaPlaylistUrl = streams[0].url;
    const mediaRes = await fetch(mediaPlaylistUrl, { signal });
    if (!mediaRes.ok) throw new Error(`Failed to fetch media playlist: HTTP ${mediaRes.status}`);
    mediaText = await mediaRes.text();
  } else {
    mediaPlaylistUrl = m3u8Url;
    mediaText = text;
  }
  const { segments } = parseMediaPlaylist(mediaText, mediaPlaylistUrl);
  if (segments.length === 0) throw new Error("No segments found in media playlist");
  const tsData = await downloadSegments(segments, onProgress, signal);
  const blob = await remuxToMp4(tsData);
  const ext = blob.type === "video/mp4" ? "mp4" : "ts";
  return { blob, ext };
}

// src/panel/downloader.ts
async function fetchBlob(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`\u4E0B\u8F7D\u5931\u8D25 HTTP ${res.status}`);
  return res.blob();
}
async function getOrCreateDir(parent, name) {
  try {
    return await parent.getDirectoryHandle(name, { create: true });
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotAllowedError") {
      console.warn(`[RednoteCollector] Edge: cannot create subdirectory "${name}" in iframe context, using parent`);
      return parent;
    }
    throw err;
  }
}
async function writeFile(dir, name, data) {
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}
function isM3u8Url(url) {
  return url.includes(".m3u8") || url.includes("m3u8");
}
async function fetchNoteDetail2(noteId, detailUrl, tabId2, listType) {
  const maxRetries = 2;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await fetchNoteDetail(noteId, detailUrl, tabId2, listType);
    if (!result.error) return result;
    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, (attempt + 1) * 1e3));
    } else {
      return result;
    }
  }
  return { noteId, type: "page", title: "", desc: "", images: [], error: "\u91CD\u8BD5\u8017\u5C3D" };
}
async function downloadNote(item2, rootDir2, config, usedNames2, authorName2, tabId2, onProgress) {
  const detail = await fetchNoteDetail2(item2.noteId, item2.detailUrl, tabId2, item2.type);
  if (detail.error) throw new Error(detail.error);
  const safeName = uniqueFilename(detail.title || item2.title, item2.noteId, usedNames2);
  const targetDir = await resolveTargetDir(rootDir2, detail.type, authorName2, safeName, config.createItemSubfolder);
  if (detail.type === "video" && detail.videoUrl) {
    onProgress?.(10);
    if (config.createItemSubfolder) {
      const videoDir = await getOrCreateDir(targetDir, "Video");
      let ext = "mp4";
      if (isM3u8Url(detail.videoUrl)) {
        const { blob, ext: m3u8Ext } = await downloadM3u8AsMp4(
          detail.videoUrl,
          (p) => onProgress?.(10 + Math.round(p.downloaded / p.total * 80))
        );
        ext = m3u8Ext;
        onProgress?.(90);
        await writeFile(videoDir, `${safeName}.${ext}`, blob);
      } else {
        onProgress?.(50);
        const blob = await fetchBlob(detail.videoUrl);
        ext = extensionFromMime(blob.type, extensionFromUrl(detail.videoUrl, "mp4"));
        onProgress?.(90);
        await writeFile(videoDir, `${safeName}.${ext}`, blob);
      }
      const mdContent2 = buildVideoMarkdown(detail, safeName, ext);
      await writeFile(targetDir, `${safeName}.md`, mdContent2);
    } else {
      let ext = "mp4";
      if (isM3u8Url(detail.videoUrl)) {
        const { blob, ext: m3u8Ext } = await downloadM3u8AsMp4(
          detail.videoUrl,
          (p) => onProgress?.(10 + Math.round(p.downloaded / p.total * 80))
        );
        ext = m3u8Ext;
        onProgress?.(90);
        await writeFile(targetDir, `${safeName}.${ext}`, blob);
      } else {
        onProgress?.(50);
        const blob = await fetchBlob(detail.videoUrl);
        ext = extensionFromMime(blob.type, extensionFromUrl(detail.videoUrl, "mp4"));
        onProgress?.(90);
        await writeFile(targetDir, `${safeName}.${ext}`, blob);
      }
      const mdContent2 = buildVideoMarkdown(detail, safeName, ext, ".");
      await writeFile(targetDir, `${safeName}.md`, mdContent2);
    }
    onProgress?.(100);
    return;
  }
  if (detail.images.length === 0) {
    throw new Error("\u65E0\u53EF\u4E0B\u8F7D\u7684\u56FE\u6587\u5185\u5BB9");
  }
  const imageDir = await getOrCreateDir(targetDir, "Image");
  const liveVideos = detail.liveVideos ?? [];
  const totalFiles = detail.images.length + liveVideos.length;
  let completed = 0;
  const imageExts = [];
  for (let i = 0; i < detail.images.length; i++) {
    const url = detail.images[i];
    const blob = await fetchBlob(url);
    const ext = extensionFromMime(blob.type, extensionFromUrl(url, "jpg"));
    imageExts.push(ext);
    await writeFile(imageDir, `${padIndex(i + 1)}.${ext}`, blob);
    completed++;
    onProgress?.(Math.round(completed / totalFiles * 90));
  }
  const liveVideoExts = {};
  for (const lv of liveVideos) {
    try {
      const blob = await fetchBlob(lv.url);
      const ext = extensionFromMime(blob.type, extensionFromUrl(lv.url, "mp4"));
      liveVideoExts[lv.index] = ext;
      await writeFile(imageDir, `${padIndex(lv.index + 1)}_live.${ext}`, blob);
    } catch {
    }
    completed++;
    onProgress?.(Math.round(completed / totalFiles * 90));
  }
  const mdContent = buildMarkdownWithExts(
    detail,
    imageExts,
    liveVideoExts,
    config.createItemSubfolder ? "Image" : "Image"
  );
  await writeFile(targetDir, `${safeName}.md`, mdContent);
  onProgress?.(100);
}
async function resolveTargetDir(rootDir2, type, authorName2, safeName, createItemSubfolder) {
  const authorDirName = sanitizeFilename(authorName2 || "\u672A\u77E5\u4F5C\u8005", 80);
  let dir = await getOrCreateDir(rootDir2, authorDirName);
  dir = await getOrCreateDir(dir, type === "video" ? "Video" : "Page");
  if (createItemSubfolder) {
    dir = await getOrCreateDir(dir, safeName);
  }
  return dir;
}
function buildMarkdownWithExts(detail, exts, liveVideoExts = {}, imageFolder = "Image") {
  const lines = [];
  const title = (detail.title || "\u65E0\u6807\u9898").trim();
  lines.push(`# ${title}`);
  lines.push("");
  const meta = ["\u91C7\u96C6\u81EA\u5C0F\u7EA2\u4E66", `noteId: ${detail.noteId}`];
  if (detail.likeCount) meta.push(`\u70B9\u8D5E: ${detail.likeCount}`);
  lines.push(`> ${meta.join(" | ")}`);
  lines.push("");
  if (detail.desc?.trim()) {
    lines.push(detail.desc.trim());
    lines.push("");
  }
  if (exts.length > 0) {
    lines.push("---");
    lines.push("");
    for (let i = 0; i < exts.length; i++) {
      lines.push(`![\u56FE${i + 1}](${imageFolder}/${padIndex(i + 1)}.${exts[i]})`);
      if (liveVideoExts[i] != null) {
        lines.push("");
        lines.push(`<video controls width="800">`);
        lines.push(`  <source src="${imageFolder}/${padIndex(i + 1)}_live.${liveVideoExts[i]}" type="video/${liveVideoExts[i]}">`);
        lines.push(`</video>`);
      }
      lines.push("");
    }
  }
  return lines.join("\n").trimEnd() + "\n";
}
function buildVideoMarkdown(detail, safeName, ext, videoFolder = "Video") {
  const lines = [];
  const title = (detail.title || "\u65E0\u6807\u9898").trim();
  lines.push(`# ${title}`);
  lines.push("");
  const meta = ["\u91C7\u96C6\u81EA\u5C0F\u7EA2\u4E66", `noteId: ${detail.noteId}`];
  if (detail.author) meta.push(`\u4F5C\u8005: ${detail.author}`);
  if (detail.likeCount) meta.push(`\u70B9\u8D5E: ${detail.likeCount}`);
  if (detail.time) {
    const date = new Date(detail.time).toLocaleString("zh-CN");
    meta.push(`\u53D1\u5E03\u65F6\u95F4: ${date}`);
  }
  if (detail.ipLocation) meta.push(`IP\u5C5E\u5730: ${detail.ipLocation}`);
  lines.push(`> ${meta.join(" | ")}`);
  lines.push("");
  if (detail.tags && detail.tags.length > 0) {
    lines.push(`**\u6807\u7B7E:** ${detail.tags.map((t) => `#${t}`).join(" ")}`);
    lines.push("");
  }
  if (detail.desc?.trim()) {
    lines.push(detail.desc.trim());
    lines.push("");
  }
  lines.push("---");
  lines.push("");
  lines.push(`<video controls width="800">`);
  lines.push(`  <source src="${videoFolder}/${safeName}.${ext}" type="video/${ext}">`);
  lines.push(`</video>`);
  lines.push("");
  return lines.join("\n").trimEnd() + "\n";
}
async function verifyDirPermission(handle) {
  const opts = { mode: "readwrite" };
  const query = await handle.queryPermission(opts);
  if (query === "granted") return true;
  if (query === "denied") return false;
  try {
    return await handle.requestPermission(opts) === "granted";
  } catch {
    return true;
  }
}
function isFileSystemAccessSupported() {
  return typeof window.showDirectoryPicker === "function";
}

// src/shared/debug-log.ts
var ENDPOINT = "http://127.0.0.1:7696/ingest/8edffb7c-9afb-4241-b57a-19b4749d2035";
var SESSION_ID = "2454cc";
function debugLog(location, message, data, hypothesisId, runId = "pre-fix") {
  fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Debug-Session-Id": SESSION_ID },
    body: JSON.stringify({
      sessionId: SESSION_ID,
      runId,
      hypothesisId,
      location,
      message,
      data,
      timestamp: Date.now()
    })
  }).catch(() => {
  });
}

// src/panel/panel.ts
var STORAGE_KEY_DIR = "rednote-download-dir";
var STORAGE_KEY_CONFIG = "rednote-download-config";
var items = [];
var filter = "all";
var filterExpanded = false;
var dateFrom = "";
var dateTo = "";
var collecting = false;
var downloading = false;
var tabId;
var rootDir = null;
var authorName;
var usedNames = /* @__PURE__ */ new Set();
var els = {
  btnStart: document.getElementById("btn-start"),
  btnStop: document.getElementById("btn-stop"),
  btnReset: document.getElementById("btn-reset"),
  startPosition: document.getElementById("start-position"),
  statVideo: document.getElementById("stat-video"),
  statPage: document.getElementById("stat-page"),
  filterType: document.getElementById("filter-type"),
  filterHeader: document.getElementById("filter-header"),
  filterArrow: document.getElementById("filter-arrow"),
  filterBody: document.getElementById("filter-body"),
  dateFrom: document.getElementById("date-from"),
  dateTo: document.getElementById("date-to"),
  noteList: document.getElementById("note-list"),
  emptyHint: document.getElementById("empty-hint"),
  btnSelectAll: document.getElementById("btn-select-all"),
  btnDownloadSelected: document.getElementById("btn-download-selected"),
  btnPickDir: document.getElementById("btn-pick-dir"),
  dirName: document.getElementById("dir-name"),
  cfgItemDir: document.getElementById("cfg-item-dir"),
  statusBar: document.getElementById("status-bar"),
  dragHandle: document.getElementById("drag-handle"),
  btnCollapse: document.getElementById("btn-collapse")
};
function setStatus(text, isError = false) {
  els.statusBar.textContent = text;
  els.statusBar.classList.toggle("error", isError);
}
function getConfig() {
  return {
    createItemSubfolder: els.cfgItemDir.checked
  };
}
function filteredItems() {
  let result = items;
  if (filter !== "all") {
    result = result.filter((i) => i.type === filter);
  }
  if (dateFrom) {
    const fromTs = new Date(dateFrom).getTime();
    result = result.filter((i) => i.time != null && i.time >= fromTs);
  }
  if (dateTo) {
    const toTs = (/* @__PURE__ */ new Date(dateTo + "T23:59:59")).getTime();
    result = result.filter((i) => i.time != null && i.time <= toTs);
  }
  return result;
}
function updateStats() {
  const videoCount = items.filter((i) => i.type === "video").length;
  const pageCount = items.filter((i) => i.type === "page").length;
  els.statVideo.textContent = String(videoCount);
  els.statPage.textContent = String(pageCount);
}
function updateDownloadButton() {
  const hasDir = !!rootDir;
  const hasSelected = items.some((i) => i.selected);
  els.btnDownloadSelected.disabled = !hasDir || !hasSelected || downloading;
}
function renderList() {
  const list = filteredItems();
  els.emptyHint.classList.toggle("hidden", list.length > 0);
  els.noteList.innerHTML = "";
  list.forEach((item2, idx) => {
    const tr = document.createElement("tr");
    const progressPct = item2.progress ?? 0;
    tr.style.setProperty("--progress", `${progressPct}%`);
    if (item2.status === "done") {
      tr.classList.add("row-done");
    } else if (item2.status === "downloading") {
      tr.classList.add("row-downloading");
    } else if (item2.status === "error") {
      tr.classList.add("row-error");
    }
    const statusLabel = item2.status === "done" ? '<span class="status-done">\u5DF2\u4E0B\u8F7D</span>' : item2.status === "error" ? `<span class="status-error" title="${escapeHtml(item2.errorMessage ?? "")}">\u5931\u8D25</span>` : item2.status === "downloading" ? '<span class="status-downloading">\u4E0B\u8F7D\u4E2D</span>' : "";
    tr.innerHTML = `
      <td class="col-idx">${idx + 1}</td>
      <td class="col-type"><span class="type-badge ${item2.type}">${item2.type === "video" ? "\u89C6\u9891" : "\u56FE\u6587"}</span></td>
      <td class="col-title" title="${escapeHtml(item2.title)}"><a class="title-link" href="${escapeHtml(item2.detailUrl)}" target="_blank" title="\u70B9\u51FB\u6253\u5F00\u8BE6\u60C5\u9875">${escapeHtml(item2.title)}</a> ${statusLabel}</td>
      <td class="col-time">${formatTime(item2.time)}</td>
      <td class="col-check"><input type="checkbox" data-id="${item2.noteId}" ${item2.selected ? "checked" : ""} /></td>
      <td class="col-action"><button class="btn sm btn-dl" data-id="${item2.noteId}">\u4E0B\u8F7D</button></td>
    `;
    els.noteList.appendChild(tr);
  });
  els.noteList.querySelectorAll("input[type=checkbox]").forEach((cb) => {
    cb.addEventListener("change", (e) => {
      const id = e.target.dataset.id;
      const note = items.find((n) => n.noteId === id);
      if (note) note.selected = e.target.checked;
      updateDownloadButton();
    });
  });
  els.noteList.querySelectorAll(".btn-dl").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const note = items.find((n) => n.noteId === id);
      if (note) void downloadSingle(note, true);
    });
  });
}
function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function formatTime(ts) {
  if (ts == null) return "\u672A\u77E5";
  if (ts === -1) return "\u83B7\u53D6\u5931\u8D25";
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function setCollectingState(active) {
  collecting = active;
  els.btnStart.disabled = active;
  els.btnStop.disabled = !active;
}
function initTabId() {
  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get("tabId"));
  tabId = id > 0 ? id : void 0;
}
async function restoreDirHandle() {
  const saved = await get(STORAGE_KEY_DIR);
  if (!saved) return;
  const ok = await verifyDirPermission(saved);
  if (ok) {
    rootDir = saved;
    els.dirName.textContent = saved.name;
    updateDownloadButton();
  }
}
async function restoreConfig() {
  const cfg = await get(STORAGE_KEY_CONFIG);
  if (cfg) {
    els.cfgItemDir.checked = cfg.createItemSubfolder;
  }
}
async function saveConfig() {
  await set(STORAGE_KEY_CONFIG, getConfig());
}
async function downloadSingle(item2, manageGlobalFlag = true) {
  if (item2.status === "done") {
    if (manageGlobalFlag) setStatus(`\u5DF2\u8DF3\u8FC7\uFF08\u5DF2\u4E0B\u8F7D\uFF09\uFF1A${item2.title}`);
    return;
  }
  if (!rootDir) {
    setStatus("\u8BF7\u5148\u9009\u62E9\u4E0B\u8F7D\u76EE\u5F55", true);
    return;
  }
  const ok = await verifyDirPermission(rootDir);
  if (!ok) {
    setStatus("\u76EE\u5F55\u6743\u9650\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9", true);
    rootDir = null;
    els.dirName.textContent = "\u672A\u9009\u62E9";
    updateDownloadButton();
    return;
  }
  item2.status = "downloading";
  item2.errorMessage = void 0;
  renderList();
  if (manageGlobalFlag) {
    downloading = true;
    updateDownloadButton();
  }
  try {
    await downloadNote(item2, rootDir, getConfig(), usedNames, authorName, tabId, (progress) => {
      item2.progress = progress;
      renderList();
    });
    item2.status = "done";
    if (manageGlobalFlag) setStatus(`\u5DF2\u4E0B\u8F7D\uFF1A${item2.title}`);
  } catch (err) {
    item2.status = "error";
    item2.errorMessage = err instanceof Error ? err.message : "\u4E0B\u8F7D\u5931\u8D25";
    if (manageGlobalFlag) {
      setStatus(`\u4E0B\u8F7D\u5931\u8D25\uFF1A${item2.title} - ${item2.errorMessage}`, true);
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
async function downloadSelected() {
  const selected = items.filter((i) => i.selected);
  if (selected.length === 0) return;
  downloading = true;
  updateDownloadButton();
  let done = 0;
  let failed = 0;
  const queue = [...selected];
  async function worker() {
    while (queue.length > 0) {
      const item2 = queue.shift();
      if (!item2) break;
      try {
        await downloadSingle(item2, false);
        done += 1;
      } catch {
        failed += 1;
      }
      setStatus(`\u6279\u91CF\u4E0B\u8F7D\u8FDB\u5EA6\uFF1A${done + failed}/${selected.length}`);
    }
  }
  await Promise.all(Array.from({ length: MAX_CONCURRENT_DOWNLOADS }, () => worker()));
  downloading = false;
  updateDownloadButton();
  setStatus(`\u6279\u91CF\u4E0B\u8F7D\u5B8C\u6210\uFF1A\u6210\u529F ${done}\uFF0C\u5931\u8D25 ${failed}`);
}
els.btnStart.addEventListener("click", async () => {
  setCollectingState(true);
  setStatus("\u6B63\u5728\u6536\u96C6\u4F5C\u54C1...");
  const startPos = els.startPosition.value;
  try {
    await chrome.runtime.sendMessage({ type: MessageType.COLLECT_START, tabId, payload: { startPosition: startPos } });
  } catch (err) {
    setCollectingState(false);
    setStatus(err instanceof Error ? err.message : "\u542F\u52A8\u6536\u96C6\u5931\u8D25", true);
  }
});
els.btnStop.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: MessageType.COLLECT_STOP, tabId });
  setStatus("\u6B63\u5728\u505C\u6B62\u6536\u96C6...");
});
els.filterHeader.addEventListener("click", () => {
  filterExpanded = !filterExpanded;
  els.filterBody.style.display = filterExpanded ? "" : "none";
  els.filterArrow.classList.toggle("open", filterExpanded);
  els.filterArrow.textContent = filterExpanded ? "\u25BC" : "\u25B6";
});
els.filterType.addEventListener("change", () => {
  filter = els.filterType.value;
  renderList();
  updateDownloadButton();
});
els.dateFrom.addEventListener("change", () => {
  dateFrom = els.dateFrom.value;
  renderList();
  updateDownloadButton();
});
els.dateTo.addEventListener("change", () => {
  dateTo = els.dateTo.value;
  renderList();
  updateDownloadButton();
});
els.btnReset.addEventListener("click", () => {
  items = [];
  usedNames.clear();
  filter = "all";
  dateFrom = "";
  dateTo = "";
  els.filterType.value = "all";
  els.dateFrom.value = "";
  els.dateTo.value = "";
  updateStats();
  renderList();
  updateDownloadButton();
  setStatus("\u5DF2\u91CD\u7F6E");
});
els.btnSelectAll.addEventListener("click", () => {
  const list = filteredItems();
  const allSelected = list.every((i) => i.selected);
  for (const item2 of list) item2.selected = !allSelected;
  renderList();
  updateDownloadButton();
});
els.btnDownloadSelected.addEventListener("click", () => void downloadSelected());
els.btnPickDir.addEventListener("click", async () => {
  if (!isFileSystemAccessSupported()) {
    setStatus("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u6587\u4EF6\u5939\u9009\u62E9\uFF0C\u8BF7\u4F7F\u7528 Chrome 86+", true);
    return;
  }
  try {
    debugLog("panel.ts:btnPickDir", "requesting picker popup", { inIframe: window !== window.top }, "H1");
    setStatus("\u6B63\u5728\u6253\u5F00\u76EE\u5F55\u9009\u62E9\u7A97\u53E3\u2026");
    const res = await chrome.runtime.sendMessage({ type: MessageType.OPEN_DIR_PICKER });
    if (res?.error) {
      setStatus(res.error, true);
    } else {
      setStatus("\u8BF7\u5728\u5F39\u51FA\u7A97\u53E3\u4E2D\u70B9\u51FB\u300C\u9009\u62E9\u6587\u4EF6\u5939\u300D");
    }
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "\u6253\u5F00\u76EE\u5F55\u9009\u62E9\u5668\u5931\u8D25", true);
  }
});
async function onDirectoryPicked(dirName) {
  const saved = await get(STORAGE_KEY_DIR);
  if (!saved) {
    setStatus("\u76EE\u5F55\u53E5\u67C4\u672A\u4FDD\u5B58\uFF0C\u8BF7\u91CD\u8BD5", true);
    return;
  }
  const ok = await verifyDirPermission(saved);
  if (!ok) {
    setStatus("\u76EE\u5F55\u6743\u9650\u672A\u6388\u4E88\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9", true);
    return;
  }
  rootDir = saved;
  els.dirName.textContent = dirName || saved.name;
  updateDownloadButton();
  setStatus(`\u5DF2\u9009\u62E9\u76EE\u5F55\uFF1A${dirName || saved.name}`);
}
els.cfgItemDir.addEventListener("change", () => void saveConfig());
var collapsed = false;
els.btnCollapse.addEventListener("click", () => {
  collapsed = !collapsed;
  document.body.classList.toggle("collapsed", collapsed);
  els.btnCollapse.textContent = collapsed ? "+" : "\u2212";
  window.parent.postMessage({ type: "PANEL_COLLAPSE", collapsed }, "*");
});
chrome.runtime.onMessage.addListener((message) => {
  if (!isExtensionMessage(message)) return;
  if (message.type === MessageType.COLLECT_PROGRESS) {
    const payload = message.payload;
    items = payload.items.map((i) => ({ ...i, selected: i.selected ?? true }));
    updateStats();
    renderList();
    updateDownloadButton();
    setStatus(`\u6536\u96C6\u4E2D\uFF1A\u5DF2\u53D1\u73B0 ${payload.items.length} \u4E2A\u4F5C\u54C1`);
  }
  if (message.type === MessageType.COLLECT_DONE) {
    const payload = message.payload;
    items = payload.items.map((i) => ({ ...i, selected: i.selected ?? true }));
    setCollectingState(false);
    updateStats();
    renderList();
    updateDownloadButton();
    setStatus(`\u6536\u96C6\u5B8C\u6210\uFF1A\u5171 ${items.length} \u4E2A\u4F5C\u54C1\uFF0C\u6B63\u5728\u83B7\u53D6\u65E5\u671F...`);
    startDateFetching();
  }
  if (message.type === MessageType.DIRECTORY_PICKED) {
    const payload = message.payload;
    debugLog("panel.ts:DIRECTORY_PICKED", "directory picked received", payload, "H1");
    void onDirectoryPicked(payload.dirName);
  }
});
var dateFetchQueue = [];
var dateFetchConcurrency = 2;
var dateFetchActive = 0;
var dateFetchTotal = 0;
var dateFetchDone = 0;
function startDateFetching() {
  const needsDate = items.filter((i) => i.time == null);
  if (needsDate.length === 0) {
    setStatus(`\u6536\u96C6\u5B8C\u6210\uFF1A\u5171 ${items.length} \u4E2A\u4F5C\u54C1`);
    return;
  }
  dateFetchQueue = needsDate.map((i) => i.noteId);
  dateFetchTotal = dateFetchQueue.length;
  dateFetchDone = 0;
  dateFetchActive = 0;
  fetchNextDates();
}
function fetchNextDates() {
  while (dateFetchActive < dateFetchConcurrency && dateFetchQueue.length > 0) {
    const noteId = dateFetchQueue.shift();
    dateFetchActive++;
    fetchDateFor(noteId);
  }
}
async function fetchDateFor(noteId) {
  try {
    const item2 = items.find((i) => i.noteId === noteId);
    if (!item2) {
      dateFetchActive--;
      dateFetchDone++;
      fetchNextDates();
      return;
    }
    const result = await chrome.runtime.sendMessage({
      type: MessageType.FETCH_NOTE_DATE,
      payload: { noteId, detailUrl: item2.detailUrl },
      tabId
    });
    if (result?.time != null) {
      item2.time = result.time;
    } else {
      item2.time = -1;
    }
  } catch {
    item.time = -1;
  }
  dateFetchActive--;
  dateFetchDone++;
  renderList();
  if (dateFetchDone >= dateFetchTotal) {
    setStatus(`\u6536\u96C6\u5B8C\u6210\uFF1A\u5171 ${items.length} \u4E2A\u4F5C\u54C1`);
  } else {
    setStatus(`\u6536\u96C6\u5B8C\u6210\uFF1A\u5171 ${items.length} \u4E2A\u4F5C\u54C1\uFF0C\u65E5\u671F\u83B7\u53D6\u4E2D ${dateFetchDone}/${dateFetchTotal}...`);
    fetchNextDates();
  }
}
async function fetchAuthorName() {
  try {
    const result = await chrome.runtime.sendMessage({
      type: MessageType.GET_AUTHOR_NAME,
      tabId
    });
    authorName = result?.authorName;
  } catch {
    authorName = void 0;
  }
}
void (async () => {
  initTabId();
  await restoreDirHandle();
  await restoreConfig();
  await fetchAuthorName();
  if (!isFileSystemAccessSupported()) {
    setStatus("\u63D0\u793A\uFF1A\u8BF7\u4F7F\u7528\u652F\u6301\u6587\u4EF6\u5939 API \u7684 Chrome \u6D4F\u89C8\u5668");
  }
  renderList();
  updateDownloadButton();
})();
