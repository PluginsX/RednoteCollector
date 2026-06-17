/**
 * M3U8 playlist parser and downloader.
 * Parses HLS master/media playlists, downloads TS segments,
 * and remuxes them into fragmented MP4 via mux.js.
 */

/* ------------------------------------------------------------------ */
/*  M3U8 Parser                                                       */
/* ------------------------------------------------------------------ */

interface M3u8Stream {
  bandwidth: number;
  resolution?: string;
  url: string;
}

interface M3u8Segment {
  duration: number;
  url: string;
}

interface ParsedMediaPlaylist {
  targetDuration: number;
  segments: M3u8Segment[];
}

/**
 * Parse a master playlist and return the list of variant streams,
 * sorted by bandwidth descending (highest quality first).
 */
export function parseMasterPlaylist(text: string, baseUrl: string): M3u8Stream[] {
  const streams: M3u8Stream[] = [];
  const lines = text.split('\n');
  let bandwidth = 0;
  let resolution: string | undefined;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      const bwMatch = line.match(/BANDWIDTH=(\d+)/);
      bandwidth = bwMatch ? parseInt(bwMatch[1], 10) : 0;
      const resMatch = line.match(/RESOLUTION=(\S+)/);
      resolution = resMatch ? resMatch[1] : undefined;
    } else if (line && !line.startsWith('#')) {
      streams.push({
        bandwidth,
        resolution,
        url: resolveUrl(baseUrl, line),
      });
      bandwidth = 0;
      resolution = undefined;
    }
  }

  streams.sort((a, b) => b.bandwidth - a.bandwidth);
  return streams;
}

/**
 * Parse a media playlist and return segment list.
 */
export function parseMediaPlaylist(text: string, baseUrl: string): ParsedMediaPlaylist {
  const segments: M3u8Segment[] = [];
  const lines = text.split('\n');
  let targetDuration = 10;
  let duration = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      targetDuration = parseInt(line.split(':')[1], 10);
    } else if (line.startsWith('#EXTINF:')) {
      duration = parseFloat(line.split(':')[1].replace(',', ''));
    } else if (line && !line.startsWith('#')) {
      segments.push({
        duration,
        url: resolveUrl(baseUrl, line),
      });
      duration = 0;
    }
  }

  return { targetDuration, segments };
}

function resolveUrl(baseUrl: string, relative: string): string {
  if (relative.startsWith('http://') || relative.startsWith('https://')) {
    return relative;
  }
  try {
    return new URL(relative, baseUrl).href;
  } catch {
    return relative;
  }
}

/* ------------------------------------------------------------------ */
/*  Segment Downloader                                                 */
/* ------------------------------------------------------------------ */

const MAX_CONCURRENT_SEGMENTS = 6;
const SEGMENT_RETRY = 3;

async function fetchArrayBuffer(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}

export interface DownloadProgress {
  downloaded: number;
  total: number;
  speed: number; // bytes per second
}

/**
 * Download all TS segments from a media playlist with concurrency control.
 * Returns the concatenated ArrayBuffer.
 */
export async function downloadSegments(
  segments: M3u8Segment[],
  onProgress?: (progress: DownloadProgress) => void,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const buffers: ArrayBuffer[] = new Array(segments.length);
  let downloaded = 0;
  const total = segments.length;
  const startTime = Date.now();

  async function downloadOne(index: number): Promise<void> {
    const url = segments[index].url;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < SEGMENT_RETRY; attempt++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      try {
        buffers[index] = await fetchArrayBuffer(url, signal);
        downloaded += 1;
        if (onProgress) {
          const elapsed = (Date.now() - startTime) / 1000;
          onProgress({
            downloaded,
            total,
            speed: elapsed > 0 ? downloaded / elapsed : 0,
          });
        }
        return;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      }
    }
    throw lastError ?? new Error(`Failed to download segment ${index}`);
  }

  // Concurrent download with a worker pool
  let nextIndex = 0;
  async function worker(): Promise<void> {
    while (nextIndex < segments.length) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const idx = nextIndex++;
      await downloadOne(idx);
    }
  }

  const workerCount = Math.min(MAX_CONCURRENT_SEGMENTS, segments.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  // Concatenate all buffers
  const totalSize = buffers.reduce((sum, buf) => sum + buf.byteLength, 0);
  const result = new Uint8Array(totalSize);
  let offset = 0;
  for (const buf of buffers) {
    result.set(new Uint8Array(buf), offset);
    offset += buf.byteLength;
  }
  return result.buffer;
}

/* ------------------------------------------------------------------ */
/*  TS → fMP4 Remuxer (using mux.js)                                  */
/* ------------------------------------------------------------------ */

declare class muxjs {
  static mp4: {
    Transmuxer: new (options?: { keepOriginalTimestamps?: boolean }) => {
      on(event: string, callback: (data: unknown) => void): void;
      push(data: Uint8Array): void;
      flush(): void;
      dispose(): void;
    };
  };
}

let muxJsLoaded = false;

/**
 * Load mux.js library dynamically.
 */
async function ensureMuxJs(): Promise<void> {
  if (muxJsLoaded || (typeof window !== 'undefined' && (window as any).muxjs)) {
    muxJsLoaded = true;
    return;
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mux.js@7.0.3/dist/mux.min.js';
    script.onload = () => {
      muxJsLoaded = true;
      resolve();
    };
    script.onerror = () => reject(new Error('Failed to load mux.js'));
    document.head.appendChild(script);
  });
}

/**
 * Remux MPEG-TS data to fragmented MP4 using mux.js.
 * Falls back to raw TS if mux.js is unavailable.
 */
export async function remuxToMp4(tsData: ArrayBuffer): Promise<Blob> {
  try {
    await ensureMuxJs();
    const mux = (window as any).muxjs;
    if (!mux) {
      return new Blob([tsData], { type: 'video/MP2T' });
    }

    const transmuxer = new mux.mp4.Transmuxer({ keepOriginalTimestamps: true });
    const mp4Chunks: Uint8Array[] = [];

    transmuxer.on('data', (segment: any) => {
      if (segment.initSegment) {
        mp4Chunks.push(new Uint8Array(segment.initSegment));
      }
      mp4Chunks.push(new Uint8Array(segment.data));
    });

    transmuxer.push(new Uint8Array(tsData));
    transmuxer.flush();
    transmuxer.dispose();

    if (mp4Chunks.length === 0) {
      return new Blob([tsData], { type: 'video/MP2T' });
    }

    return new Blob(mp4Chunks, { type: 'video/mp4' });
  } catch {
    // If remuxing fails, return raw TS data
    return new Blob([tsData], { type: 'video/MP2T' });
  }
}

/* ------------------------------------------------------------------ */
/*  High-level: download M3U8 video as MP4                            */
/* ------------------------------------------------------------------ */

/**
 * Download an M3U8 video and return it as an MP4 Blob.
 * Handles both master playlists (selects highest quality) and
 * media playlists (downloads all segments).
 */
export async function downloadM3u8AsMp4(
  m3u8Url: string,
  onProgress?: (progress: DownloadProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; ext: string }> {
  // Step 1: Fetch the m3u8 content
  const res = await fetch(m3u8Url, { signal });
  if (!res.ok) throw new Error(`Failed to fetch m3u8: HTTP ${res.status}`);
  const text = await res.text();

  // Step 2: Determine if it's a master or media playlist
  const isMaster = text.includes('#EXT-X-STREAM-INF');

  let mediaPlaylistUrl: string;
  let mediaText: string;

  if (isMaster) {
    const streams = parseMasterPlaylist(text, m3u8Url);
    if (streams.length === 0) throw new Error('No streams found in master playlist');
    // Select highest quality
    mediaPlaylistUrl = streams[0].url;
    const mediaRes = await fetch(mediaPlaylistUrl, { signal });
    if (!mediaRes.ok) throw new Error(`Failed to fetch media playlist: HTTP ${mediaRes.status}`);
    mediaText = await mediaRes.text();
  } else {
    mediaPlaylistUrl = m3u8Url;
    mediaText = text;
  }

  // Step 3: Parse media playlist
  const { segments } = parseMediaPlaylist(mediaText, mediaPlaylistUrl);
  if (segments.length === 0) throw new Error('No segments found in media playlist');

  // Step 4: Download all segments
  const tsData = await downloadSegments(segments, onProgress, signal);

  // Step 5: Remux to MP4
  const blob = await remuxToMp4(tsData);
  const ext = blob.type === 'video/mp4' ? 'mp4' : 'ts';

  return { blob, ext };
}
