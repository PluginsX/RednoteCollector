import type {
  CollectDonePayload,
  CollectProgressPayload,
  NoteDetailResult,
  NoteItem,
} from './types';

export const MessageType = {
  COLLECT_START: 'COLLECT_START',
  COLLECT_STOP: 'COLLECT_STOP',
  COLLECT_PROGRESS: 'COLLECT_PROGRESS',
  COLLECT_DONE: 'COLLECT_DONE',
  FETCH_NOTE_DETAIL: 'FETCH_NOTE_DETAIL',
  NOTE_DETAIL_RESULT: 'NOTE_DETAIL_RESULT',
  GET_TAB_ID: 'GET_TAB_ID',
  TAB_ID_RESPONSE: 'TAB_ID_RESPONSE',
  REFRESH_DETAIL_URL: 'REFRESH_DETAIL_URL',
  OPEN_DIR_PICKER: 'OPEN_DIR_PICKER',
  DIRECTORY_PICKED: 'DIRECTORY_PICKED',
  FETCH_VIDEO_VIA_TAB: 'FETCH_VIDEO_VIA_TAB',
  FETCH_NOTE_DATE: 'FETCH_NOTE_DATE',
  GET_AUTHOR_NAME: 'GET_AUTHOR_NAME',
} as const;

export type MessageTypeValue = (typeof MessageType)[keyof typeof MessageType];

export interface ExtensionMessage {
  type: MessageTypeValue;
  payload?: unknown;
  tabId?: number;
}

export interface FetchNoteDetailPayload {
  noteId: string;
  detailUrl: string;
  listType?: 'video' | 'page';
}

export interface FetchVideoViaTabPayload {
  noteId: string;
  detailUrl: string;
}

export interface FetchVideoViaTabResult {
  noteId: string;
  videoUrl?: string;
  error?: string;
}

export interface FetchNoteDatePayload {
  noteId: string;
  detailUrl: string;
}

export interface FetchNoteDateResult {
  noteId: string;
  time?: number;
  error?: string;
}

export interface GetAuthorNameResult {
  authorName?: string;
}

export interface RefreshDetailUrlPayload {
  noteId: string;
}

export interface RefreshDetailUrlResult {
  noteId: string;
  detailUrl?: string;
}

export function isExtensionMessage(msg: unknown): msg is ExtensionMessage {
  return (
    typeof msg === 'object' &&
    msg !== null &&
    'type' in msg &&
    typeof (msg as ExtensionMessage).type === 'string'
  );
}

export type MessagePayloadMap = {
  [MessageType.COLLECT_START]: undefined;
  [MessageType.COLLECT_STOP]: undefined;
  [MessageType.COLLECT_PROGRESS]: CollectProgressPayload;
  [MessageType.COLLECT_DONE]: CollectDonePayload;
  [MessageType.FETCH_NOTE_DETAIL]: FetchNoteDetailPayload;
  [MessageType.NOTE_DETAIL_RESULT]: NoteDetailResult;
  [MessageType.GET_TAB_ID]: undefined;
  [MessageType.TAB_ID_RESPONSE]: { tabId: number };
  [MessageType.REFRESH_DETAIL_URL]: RefreshDetailUrlPayload | RefreshDetailUrlResult;
  [MessageType.OPEN_DIR_PICKER]: undefined;
  [MessageType.DIRECTORY_PICKED]: { dirName: string };
  [MessageType.FETCH_VIDEO_VIA_TAB]: FetchVideoViaTabPayload | FetchVideoViaTabResult;
  [MessageType.FETCH_NOTE_DATE]: FetchNoteDatePayload | FetchNoteDateResult;
  [MessageType.GET_AUTHOR_NAME]: GetAuthorNameResult;
};

export function sendToRuntime(message: ExtensionMessage): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}

export async function fetchNoteDetail(
  noteId: string,
  detailUrl: string,
  tabId?: number,
  listType?: 'video' | 'page'
): Promise<NoteDetailResult> {
  const response = (await chrome.runtime.sendMessage({
    type: MessageType.FETCH_NOTE_DETAIL,
    payload: { noteId, detailUrl, listType },
    tabId,
  })) as NoteDetailResult | undefined;
  if (!response) {
    return { noteId, type: 'page', title: '', desc: '', images: [], error: '无响应' };
  }
  return response;
}

export function noteItemsEqual(a: NoteItem[], b: NoteItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, i) => item.noteId === b[i]?.noteId);
}
