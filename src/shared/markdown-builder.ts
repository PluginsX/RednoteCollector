import type { NoteDetailResult } from './types';
import { padIndex } from './filename';

export function buildMarkdown(detail: NoteDetailResult, imageCount: number): string {
  const lines: string[] = [];
  const title = detail.title.trim() || '无标题';
  lines.push(`# ${title}`);
  lines.push('');
  const meta: string[] = ['采集自小红书', `noteId: ${detail.noteId}`];
  if (detail.likeCount) meta.push(`点赞: ${detail.likeCount}`);
  lines.push(`> ${meta.join(' | ')}`);
  lines.push('');

  if (detail.desc?.trim()) {
    lines.push(detail.desc.trim());
    lines.push('');
  }

  if (imageCount > 0) {
    lines.push('---');
    lines.push('');
    for (let i = 1; i <= imageCount; i++) {
      lines.push(`![图${i}](Image/${padIndex(i)}.jpg)`);
      lines.push('');
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}
