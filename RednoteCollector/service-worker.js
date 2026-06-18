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

// src/background/service-worker.ts
async function fetchVideoUrlViaTab(noteId, detailUrl) {
  let tabId;
  try {
    const tab = await chrome.tabs.create({ url: detailUrl, active: false });
    tabId = tab.id;
    if (!tabId) throw new Error("\u65E0\u6CD5\u521B\u5EFA\u6807\u7B7E\u9875");
    await waitForTabLoad(tabId);
    const videoUrl = await pollForVideoUrl(tabId, noteId);
    if (videoUrl) {
      return { noteId, videoUrl };
    }
    return { noteId, error: "Tab\u65B9\u5F0F\uFF1A\u9875\u9762\u52A0\u8F7D\u540E\u4ECD\u672A\u627E\u5230\u89C6\u9891\u5730\u5740" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tab\u65B9\u5F0F\u63D0\u53D6\u5931\u8D25";
    return { noteId, error: message };
  } finally {
    if (tabId !== void 0) {
      chrome.tabs.remove(tabId).catch(() => {
      });
    }
  }
}
function waitForTabLoad(tabId) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("Tab\u52A0\u8F7D\u8D85\u65F6"));
    }, 3e4);
    const listener = (updatedTabId, info) => {
      if (updatedTabId === tabId && info.status === "complete") {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}
async function pollForVideoUrl(tabId, noteId) {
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
        world: "MAIN"
        // Run in the page's main world to access window.__INITIAL_STATE__
      });
      const url = result?.[0]?.result;
      if (url) return url;
    } catch {
      return null;
    }
  }
  return null;
}
function extractVideoUrlFromPage(noteId) {
  const state = window.__INITIAL_STATE__;
  if (!state?.note?.noteDetailMap) return null;
  const entries = Object.entries(state.note.noteDetailMap);
  const noteIdFromState = entries[0]?.[0];
  const note = entries[0]?.[1]?.note;
  if (!note) return null;
  const video = note.video;
  if (!video) return null;
  const key = video.consumer?.originVideoKey ?? video.consumer?.origin_video_key;
  if (key && typeof key === "string") {
    return "https://sns-video-bd.xhscdn.com/" + key;
  }
  const streams = video.media?.stream;
  if (streams) {
    for (const codec of ["h264", "h265", "av1", "h266", "vp9"]) {
      const arr = streams[codec];
      if (!Array.isArray(arr) || arr.length === 0) continue;
      const entry = arr[0];
      if (typeof entry.master_url === "string") return entry.master_url;
      if (typeof entry.url === "string") return entry.url;
      if (Array.isArray(entry.backup_urls) && entry.backup_urls.length > 0) {
        return entry.backup_urls[0];
      }
    }
  }
  const found = findUrlInObject(video, 0);
  if (found) return found;
  try {
    const resources = performance.getEntriesByType("resource");
    for (const r of resources) {
      const url = r.name;
      if (url.includes(".xhscdn.com/") && (url.includes(".mp4") || url.includes(".m3u8") || url.includes("/stream/"))) {
        return url;
      }
    }
  } catch {
  }
  return null;
  function findUrlInObject(obj, depth) {
    if (depth > 10 || !obj || typeof obj !== "object") return null;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        const f = findUrlInObject(item, depth + 1);
        if (f) return f;
      }
      return null;
    }
    for (const [, value] of Object.entries(obj)) {
      if (typeof value === "string" && value.startsWith("http") && value.includes(".xhscdn.com/")) {
        return value;
      }
      if (typeof value === "object") {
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
      sendResponse({ ok: false, error: "\u65E0\u6CD5\u786E\u5B9A\u6807\u7B7E\u9875" });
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
      sendResponse({ error: "\u65E0\u6CD5\u786E\u5B9A\u6807\u7B7E\u9875" });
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
      sendResponse({ authorName: void 0 });
      return true;
    }
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse({ authorName: void 0 });
        return;
      }
      sendResponse(response ?? { authorName: void 0 });
    });
    return true;
  }
  if (message.type === MessageType.OPEN_DIR_PICKER) {
    debugLog("service-worker.ts:OPEN_DIR_PICKER", "opening picker popup", {}, "H1");
    chrome.windows.create(
      {
        url: chrome.runtime.getURL("picker/picker.html"),
        type: "popup",
        width: 420,
        height: 220,
        focused: true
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
    debugLog("service-worker.ts:DIRECTORY_PICKED", "broadcasting directory picked", message.payload ?? {}, "H1");
    chrome.runtime.sendMessage(message).catch(() => {
    });
    sendResponse({ ok: true });
    return true;
  }
  if (message.type === MessageType.GET_TAB_ID) {
    sendResponse({ tabId: sender.tab?.id ?? null });
    return true;
  }
  if (message.type === MessageType.FETCH_VIDEO_VIA_TAB) {
    const payload = message.payload;
    fetchVideoUrlViaTab(payload.noteId, payload.detailUrl).then((result) => sendResponse(result)).catch((err) => {
      sendResponse({ noteId: payload.noteId, error: err instanceof Error ? err.message : "\u672A\u77E5\u9519\u8BEF" });
    });
    return true;
  }
  return false;
});
