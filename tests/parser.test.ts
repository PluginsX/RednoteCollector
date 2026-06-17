import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, it, expect } from 'vitest';
import {
  parseInitialStateFromScript,
  getListNotesFromState,
  rawNoteToItem,
  parseNoteFromDomElement,
  extractVideoUrl,
  extractImageUrls,
} from '../src/shared/state-parser';
import { sanitizeFilename, uniqueFilename, padIndex } from '../src/shared/filename';
import { buildMarkdown } from '../src/shared/markdown-builder';

const htmlPath = resolve(__dirname, '../Test/luckyofc - 小红书.html');
const html = readFileSync(htmlPath, 'utf8');

describe('state-parser', () => {
  const state = parseInitialStateFromScript(html);

  it('parses __INITIAL_STATE__ with 32 initial notes', () => {
    expect(state).not.toBeNull();
    const notes = getListNotesFromState(state);
    expect(notes.length).toBe(32);
  });

  it('maps video and normal notes correctly', () => {
    const notes = getListNotesFromState(state);
    const video = notes.find((n) => n.noteCard?.type === 'video');
    const normal = notes.find((n) => n.noteCard?.type === 'normal');
    expect(video).toBeDefined();
    expect(normal).toBeDefined();

    const videoItem = rawNoteToItem(video!, '6534841b000000000301d9ee');
    const normalItem = rawNoteToItem(normal!, '6534841b000000000301d9ee');
    expect(videoItem?.type).toBe('video');
    expect(normalItem?.type).toBe('page');
    expect(videoItem?.noteId).toBeTruthy();
    expect(normalItem?.title).toBeTruthy();
  });
});

describe('dom-parser offline html', () => {
  it('finds many note-item sections in saved html', () => {
    const count = (html.match(/class="note-item"/g) ?? []).length;
    expect(count).toBeGreaterThanOrEqual(80);
  });

  it('play-icon count indicates videos', () => {
    const playIcons = (html.match(/class="play-icon"/g) ?? []).length;
    expect(playIcons).toBeGreaterThan(10);
  });
});

describe('filename', () => {
  it('sanitizes invalid characters', () => {
    expect(sanitizeFilename('a/b:c*d?')).toBe('a_b_c_d_');
  });

  it('deduplicates filenames', () => {
    const used = new Set<string>();
    const a = uniqueFilename('标题', 'abc123456789', used);
    const b = uniqueFilename('标题', 'def987654321', used);
    expect(a).not.toBe(b);
  });

  it('pads index', () => {
    expect(padIndex(1)).toBe('001');
    expect(padIndex(12)).toBe('012');
  });
});

describe('markdown-builder', () => {
  it('builds markdown with images', () => {
    const md = buildMarkdown(
      {
        noteId: 'test123',
        type: 'page',
        title: '读研第一天',
        desc: '正文内容',
        likeCount: '42',
        images: ['http://example.com/1.jpg', 'http://example.com/2.jpg'],
      },
      2
    );
    expect(md).toContain('# 读研第一天');
    expect(md).toContain('正文内容');
    expect(md).toContain('![图1](Image/001.jpg)');
    expect(md).toContain('![图2](Image/002.jpg)');
  });
});

describe('media extractors', () => {
  it('extracts video url from originVideoKey', () => {
    const url = extractVideoUrl({
      video: { consumer: { originVideoKey: 'abc123' } },
    });
    expect(url).toBe('https://sns-video-bd.xhscdn.com/abc123');
  });

  it('extracts image urls in order', () => {
    const urls = extractImageUrls({
      imageList: [
        { urlDefault: 'http://a.com/1.jpg' },
        { urlDefault: 'http://a.com/2.jpg' },
      ],
    });
    expect(urls).toEqual(['http://a.com/1.jpg', 'http://a.com/2.jpg']);
  });
});

describe('parseNoteFromDomElement with JSDOM-like minimal html', () => {
  it('parses a note item element', () => {
    document.body.innerHTML = `
      <section class="note-item" data-index="0">
        <a href="https://www.xiaohongshu.com/explore/abc123" style="display:none"></a>
        <a class="cover" href="https://www.xiaohongshu.com/user/profile/u1/abc123?xsec_token=tok">
          <img src="cover.jpg" />
          <span class="play-icon"></span>
        </a>
        <div class="footer">
          <a class="title"><span>测试标题</span></a>
          <span class="like-wrapper"><span class="count">10</span></span>
        </div>
      </section>
    `;
    const el = document.querySelector('.note-item')!;
    const item = parseNoteFromDomElement(el, 0, 'u1');
    expect(item?.noteId).toBe('abc123');
    expect(item?.type).toBe('video');
    expect(item?.title).toBe('测试标题');
  });
});
