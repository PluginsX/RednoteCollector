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
function set(key, value, customStore = defaultGetStore()) {
  return customStore("readwrite", (store) => {
    store.put(value, key);
    return promisifyRequest(store.transaction);
  });
}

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

// src/picker/picker.ts
var STORAGE_KEY_DIR = "rednote-download-dir";
var btn = document.getElementById("btn-pick");
var status = document.getElementById("status");
function setStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}
btn.addEventListener("click", async () => {
  debugLog("picker.ts:click", "picker button clicked", { isTopLevel: window === window.top }, "H1");
  try {
    if (typeof window.showDirectoryPicker !== "function") {
      setStatus("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u6587\u4EF6\u5939\u9009\u62E9 API", true);
      return;
    }
    const handle = await window.showDirectoryPicker({ mode: "readwrite" });
    await set(STORAGE_KEY_DIR, handle);
    debugLog("picker.ts:success", "directory picked", { dirName: handle.name }, "H1");
    await chrome.runtime.sendMessage({
      type: MessageType.DIRECTORY_PICKED,
      payload: { dirName: handle.name }
    });
    setStatus(`\u5DF2\u9009\u62E9\uFF1A${handle.name}\uFF0C\u7A97\u53E3\u5373\u5C06\u5173\u95ED\u2026`);
    setTimeout(() => window.close(), 600);
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "Error";
    const msg = err instanceof Error ? err.message : "\u9009\u62E9\u5931\u8D25";
    debugLog("picker.ts:error", "picker failed", { name, msg }, "H1");
    if (name === "AbortError") {
      setStatus("\u5DF2\u53D6\u6D88\u9009\u62E9");
      return;
    }
    setStatus(msg, true);
  }
});
