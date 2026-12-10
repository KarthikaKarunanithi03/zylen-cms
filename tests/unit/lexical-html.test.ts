import { describe, expect, it } from 'vitest';
import { lexicalToHtml, safeUrl } from '@/lib/lexical-html';

const doc = (...children: unknown[]) => ({ root: { type: 'root', children } });
const p = (...children: unknown[]) => ({ type: 'paragraph', children });
const t = (text: string, format = 0) => ({ type: 'text', text, format });

describe('lexicalToHtml', () => {
  it('renders allowed formatting', () => {
    expect(lexicalToHtml(doc({ type: 'heading', tag: 'h2', children: [t('Hi')] }, p(t('a', 1), t('b', 2), t('c', 8))))).toBe(
      '<h2>Hi</h2><p><strong>a</strong><em>b</em><u>c</u></p>',
    );
    expect(lexicalToHtml(doc({ type: 'list', listType: 'number', children: [{ type: 'listitem', children: [t('x')] }] }))).toBe(
      '<ol><li>x</li></ol>',
    );
  });

  it('escapes text, so raw HTML cannot get through', () => {
    expect(lexicalToHtml(doc(p(t('<script>alert(1)</script>'))))).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  });

  it('drops unknown nodes and unsafe heading levels', () => {
    expect(lexicalToHtml(doc({ type: 'iframe', src: 'https://evil' }, { type: 'heading', tag: 'h1', children: [t('x')] }))).toBe('<p>x</p>');
  });

  it('keeps only safe link protocols and adds rel', () => {
    const link = (url: string) => doc(p({ type: 'link', fields: { url, newTab: true }, children: [t('go')] }));
    expect(lexicalToHtml(link('https://example.com/a?b=1&c=2'))).toBe(
      '<p><a href="https://example.com/a?b=1&amp;c=2" rel="noopener noreferrer" target="_blank">go</a></p>',
    );
    expect(lexicalToHtml(link('javascript:alert(1)'))).toBe('<p>go</p>');
    expect(safeUrl('mailto:a@b.c')).toBe('mailto:a@b.c');
    expect(safeUrl('data:text/html,x')).toBeNull();
  });

  it('handles empty or invalid input', () => {
    expect(lexicalToHtml(null)).toBe('');
    expect(lexicalToHtml({})).toBe('');
  });
});
