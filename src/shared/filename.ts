const INVALID_CHARS = /[\\/:*?"<>|]/g;
const MAX_FILENAME_LENGTH = 80;

export function sanitizeFilename(name: string, maxLen = MAX_FILENAME_LENGTH): string {
  const cleaned = name.replace(INVALID_CHARS, '_').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'untitled';
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen).trim();
}

export function uniqueFilename(
  title: string,
  noteId: string,
  usedNames: Set<string>
): string {
  let base = sanitizeFilename(title);
  if (!usedNames.has(base)) {
    usedNames.add(base);
    return base;
  }
  const suffix = noteId.slice(-6);
  const candidate = sanitizeFilename(`${base}_${suffix}`, MAX_FILENAME_LENGTH);
  usedNames.add(candidate);
  return candidate;
}

export function extensionFromUrl(url: string, fallback = 'jpg'): string {
  try {
    const pathname = new URL(url).pathname;
    const match = pathname.match(/\.([a-z0-9]+)(?:!|$)/i);
    if (match) {
      const ext = match[1].toLowerCase();
      if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov'].includes(ext)) {
        return ext === 'jpeg' ? 'jpg' : ext;
      }
    }
  } catch {
    /* ignore */
  }
  return fallback;
}

export function extensionFromMime(mime: string, fallback = 'jpg'): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
  };
  return map[mime] ?? fallback;
}

export function padIndex(n: number): string {
  return String(n).padStart(3, '0');
}
