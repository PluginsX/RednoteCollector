import { set } from 'idb-keyval';
import { MessageType } from '../shared/messaging';
import { debugLog } from '../shared/debug-log';

const STORAGE_KEY_DIR = 'rednote-download-dir';

const btn = document.getElementById('btn-pick') as HTMLButtonElement;
const status = document.getElementById('status')!;

function setStatus(text: string, isError = false): void {
  status.textContent = text;
  status.classList.toggle('error', isError);
}

btn.addEventListener('click', async () => {
  // #region agent log
  debugLog('picker.ts:click', 'picker button clicked', { isTopLevel: window === window.top }, 'H1');
  // #endregion
  try {
    if (typeof window.showDirectoryPicker !== 'function') {
      setStatus('当前浏览器不支持文件夹选择 API', true);
      return;
    }
    const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
    await set(STORAGE_KEY_DIR, handle);
    // #region agent log
    debugLog('picker.ts:success', 'directory picked', { dirName: handle.name }, 'H1');
    // #endregion
    await chrome.runtime.sendMessage({
      type: MessageType.DIRECTORY_PICKED,
      payload: { dirName: handle.name },
    });
    setStatus(`已选择：${handle.name}，窗口即将关闭…`);
    setTimeout(() => window.close(), 600);
  } catch (err) {
    const name = err instanceof DOMException ? err.name : 'Error';
    const msg = err instanceof Error ? err.message : '选择失败';
    // #region agent log
    debugLog('picker.ts:error', 'picker failed', { name, msg }, 'H1');
    // #endregion
    if (name === 'AbortError') {
      setStatus('已取消选择');
      return;
    }
    setStatus(msg, true);
  }
});
