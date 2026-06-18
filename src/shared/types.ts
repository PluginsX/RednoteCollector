export type NoteType = 'video' | 'page';
export type NoteStatus = 'collected' | 'downloading' | 'done' | 'error';
export type FilterType = 'all' | 'video' | 'page';

export interface NoteItem {
  noteId: string;
  type: NoteType;
  title: string;
  detailUrl: string;
  xsecToken: string;
  isPinned: boolean;
  likeCount: string;
  time?: number;
  index: number;
  selected: boolean;
  status: NoteStatus;
  errorMessage?: string;
  /** 下载进度 0-100，用于进度条背景 */
  progress?: number;
}

export interface CollectProgressPayload {
  scanned: number;
  videoCount: number;
  pageCount: number;
  items: NoteItem[];
}

export interface CollectDonePayload {
  items: NoteItem[];
}

export interface NoteDetailResult {
  noteId: string;
  type: NoteType;
  title: string;
  desc: string;
  likeCount?: string;
  time?: number;
  ipLocation?: string;
  tags?: string[];
  author?: string;
  videoUrl?: string;
  images: string[];
  liveVideos?: { index: number; url: string }[];
  error?: string;
}

export interface DownloadConfig {
  createItemSubfolder: boolean;
}

export const MAX_COLLECT_ITEMS = 2000;
export const SCROLL_WAIT_MS = 1000;
export const STALE_SCROLL_ROUNDS = 3;
export const MAX_CONCURRENT_DOWNLOADS = 2;
export const FETCH_TIMEOUT_MS = 120_000;
