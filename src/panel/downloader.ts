import type { NoteDetailResult, NoteItem, DownloadConfig } from '../shared/types';
import {
  uniqueFilename,
  extensionFromUrl,
  extensionFromMime,
  padIndex,
  sanitizeFilename,
} from '../shared/filename';
import { fetchNoteDetail as fetchNoteDetailRaw } from '../shared/messaging';
import { downloadM3u8AsMp4 } from '../shared/m3u8-downloader';

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`);
  return res.blob();
}

/**
 * Wrap getDirectoryHandle with fallback for Edge's stricter iframe policy.
 * In Edge, getDirectoryHandle({ create: true }) may throw NotAllowedError
 * when called from an extension iframe. Fall back to the parent directory.
 */
async function getOrCreateDir(
  parent: FileSystemDirectoryHandle,
  name: string
): Promise<FileSystemDirectoryHandle> {
  try {
    return await parent.getDirectoryHandle(name, { create: true });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      console.warn(`[RednoteCollector] Edge: cannot create subdirectory "${name}" in iframe context, using parent`);
      return parent;
    }
    throw err;
  }
}

async function writeFile(
  dir: FileSystemDirectoryHandle,
  name: string,
  data: Blob | string
): Promise<void> {
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

/**
 * Check if a URL is an m3u8 playlist.
 */
function isM3u8Url(url: string): boolean {
  return url.includes('.m3u8') || url.includes('m3u8');
}

/**
 * Fetch note detail with retry (handles occasional Chrome failures).
 */
async function fetchNoteDetail(
  noteId: string,
  detailUrl: string,
  tabId?: number,
  listType?: 'video' | 'page'
): Promise<NoteDetailResult> {
  const maxRetries = 2;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await fetchNoteDetailRaw(noteId, detailUrl, tabId, listType);
    if (!result.error) return result;
    if (attempt < maxRetries) {
      // Wait before retry (exponential backoff)
      await new Promise((r) => setTimeout(r, (attempt + 1) * 1000));
    } else {
      return result;
    }
  }
  return { noteId, type: 'page', title: '', desc: '', images: [], error: '重试耗尽' };
}

export async function downloadNote(
  item: NoteItem,
  rootDir: FileSystemDirectoryHandle,
  config: DownloadConfig,
  usedNames: Set<string>,
  authorName?: string,
  tabId?: number,
  onProgress?: (progress: number) => void
): Promise<void> {
  const detail = await fetchNoteDetail(item.noteId, item.detailUrl, tabId, item.type);
  if (detail.error) throw new Error(detail.error);

  const safeName = uniqueFilename(detail.title || item.title, item.noteId, usedNames);
  const targetDir = await resolveTargetDir(rootDir, detail.type, authorName, safeName, config.createItemSubfolder);

  if (detail.type === 'video' && detail.videoUrl) {
    onProgress?.(10);
    if (config.createItemSubfolder) {
      const videoDir = await getOrCreateDir(targetDir, 'Video');
      let ext = 'mp4';
      if (isM3u8Url(detail.videoUrl)) {
        const { blob, ext: m3u8Ext } = await downloadM3u8AsMp4(
          detail.videoUrl,
          (p) => onProgress?.(10 + Math.round((p.downloaded / p.total) * 80))
        );
        ext = m3u8Ext;
        onProgress?.(90);
        await writeFile(videoDir, `${safeName}.${ext}`, blob);
      } else {
        onProgress?.(50);
        const blob = await fetchBlob(detail.videoUrl);
        ext = extensionFromMime(blob.type, extensionFromUrl(detail.videoUrl, 'mp4'));
        onProgress?.(90);
        await writeFile(videoDir, `${safeName}.${ext}`, blob);
      }
      const mdContent = buildVideoMarkdown(detail, safeName, ext);
      await writeFile(targetDir, `${safeName}.md`, mdContent);
    } else {
      let ext = 'mp4';
      if (isM3u8Url(detail.videoUrl)) {
        const { blob, ext: m3u8Ext } = await downloadM3u8AsMp4(
          detail.videoUrl,
          (p) => onProgress?.(10 + Math.round((p.downloaded / p.total) * 80))
        );
        ext = m3u8Ext;
        onProgress?.(90);
        await writeFile(targetDir, `${safeName}.${ext}`, blob);
      } else {
        onProgress?.(50);
        const blob = await fetchBlob(detail.videoUrl);
        ext = extensionFromMime(blob.type, extensionFromUrl(detail.videoUrl, 'mp4'));
        onProgress?.(90);
        await writeFile(targetDir, `${safeName}.${ext}`, blob);
      }
      const mdContent = buildVideoMarkdown(detail, safeName, ext, '.');
      await writeFile(targetDir, `${safeName}.md`, mdContent);
    }
    onProgress?.(100);
    return;
  }

  if (detail.images.length === 0) {
    throw new Error('无可下载的图文内容');
  }

  const imageDir = await getOrCreateDir(targetDir, 'Image');
  const liveVideos = detail.liveVideos ?? [];
  const totalFiles = detail.images.length + liveVideos.length;
  let completed = 0;

  const imageExts: string[] = [];
  for (let i = 0; i < detail.images.length; i++) {
    const url = detail.images[i];
    const blob = await fetchBlob(url);
    const ext = extensionFromMime(blob.type, extensionFromUrl(url, 'jpg'));
    imageExts.push(ext);
    await writeFile(imageDir, `${padIndex(i + 1)}.${ext}`, blob);
    completed++;
    onProgress?.(Math.round((completed / totalFiles) * 90));
  }

  // Download live photo videos alongside images
  const liveVideoExts: Record<number, string> = {};
  for (const lv of liveVideos) {
    try {
      const blob = await fetchBlob(lv.url);
      const ext = extensionFromMime(blob.type, extensionFromUrl(lv.url, 'mp4'));
      liveVideoExts[lv.index] = ext;
      await writeFile(imageDir, `${padIndex(lv.index + 1)}_live.${ext}`, blob);
    } catch {
      // Live video download failed, skip silently
    }
    completed++;
    onProgress?.(Math.round((completed / totalFiles) * 90));
  }

  const mdContent = buildMarkdownWithExts(
    detail,
    imageExts,
    liveVideoExts,
    config.createItemSubfolder ? 'Image' : 'Image'
  );
  await writeFile(targetDir, `${safeName}.md`, mdContent);
  onProgress?.(100);
}

async function resolveTargetDir(
  rootDir: FileSystemDirectoryHandle,
  type: 'video' | 'page',
  authorName: string | undefined,
  safeName: string,
  createItemSubfolder: boolean
): Promise<FileSystemDirectoryHandle> {
  const authorDirName = sanitizeFilename(authorName || '未知作者', 80);
  let dir = await getOrCreateDir(rootDir, authorDirName);
  dir = await getOrCreateDir(dir, type === 'video' ? 'Video' : 'Page');
  if (createItemSubfolder) {
    dir = await getOrCreateDir(dir, safeName);
  }
  return dir;
}

function buildMarkdownWithExts(
  detail: NoteDetailResult,
  exts: string[],
  liveVideoExts: Record<number, string> = {},
  imageFolder = 'Image'
): string {
  const lines: string[] = [];
  const title = (detail.title || '无标题').trim();
  lines.push(`# ${title}`);
  lines.push('');
  const meta = ['采集自小红书', `noteId: ${detail.noteId}`];
  if (detail.likeCount) meta.push(`点赞: ${detail.likeCount}`);
  lines.push(`> ${meta.join(' | ')}`);
  lines.push('');

  if (detail.desc?.trim()) {
    lines.push(detail.desc.trim());
    lines.push('');
  }

  if (exts.length > 0) {
    lines.push('---');
    lines.push('');
    for (let i = 0; i < exts.length; i++) {
      lines.push(`![图${i + 1}](${imageFolder}/${padIndex(i + 1)}.${exts[i]})`);
      // If this image has a live video, embed it
      if (liveVideoExts[i] != null) {
        lines.push('');
        lines.push(`<video controls width="800">`);
        lines.push(`  <source src="${imageFolder}/${padIndex(i + 1)}_live.${liveVideoExts[i]}" type="video/${liveVideoExts[i]}">`);
        lines.push(`</video>`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

function buildVideoMarkdown(detail: NoteDetailResult, safeName: string, ext: string, videoFolder = 'Video'): string {
  const lines: string[] = [];
  const title = (detail.title || '无标题').trim();
  lines.push(`# ${title}`);
  lines.push('');

  const meta: string[] = ['采集自小红书', `noteId: ${detail.noteId}`];
  if (detail.author) meta.push(`作者: ${detail.author}`);
  if (detail.likeCount) meta.push(`点赞: ${detail.likeCount}`);
  if (detail.time) {
    const date = new Date(detail.time).toLocaleString('zh-CN');
    meta.push(`发布时间: ${date}`);
  }
  if (detail.ipLocation) meta.push(`IP属地: ${detail.ipLocation}`);
  lines.push(`> ${meta.join(' | ')}`);
  lines.push('');

  if (detail.tags && detail.tags.length > 0) {
    lines.push(`**标签:** ${detail.tags.map((t) => `#${t}`).join(' ')}`);
    lines.push('');
  }

  if (detail.desc?.trim()) {
    lines.push(detail.desc.trim());
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push(`<video controls width="800">`);
  lines.push(`  <source src="${videoFolder}/${safeName}.${ext}" type="video/${ext}">`);
  lines.push(`</video>`);
  lines.push('');

  return lines.join('\n').trimEnd() + '\n';
}

export async function verifyDirPermission(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  const opts = { mode: 'readwrite' as const };
  const query = await handle.queryPermission(opts);
  if (query === 'granted') return true;
  if (query === 'denied') return false;
  // 'prompt' state: try requestPermission, but it may fail in iframe context
  try {
    return (await handle.requestPermission(opts)) === 'granted';
  } catch {
    // Iframe context may not support requestPermission; assume handle is still usable
    return true;
  }
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window.showDirectoryPicker === 'function';
}

export async function pickDownloadDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (!isFileSystemAccessSupported()) return null;
  try {
    return await window.showDirectoryPicker({ mode: 'readwrite' });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null;
    throw err;
  }
}

export { sanitizeFilename };
