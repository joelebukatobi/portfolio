import { describe, it, expect } from 'vitest';
import { blogPostContent } from '../../../src/app/templates/pages/blog/post.js';

// Pull getCodeText out of the rendered page script and run it against a
// minimal fake DOM, so the real shipped function is what gets tested.
function getCodeTextFromPage() {
  const html = blogPostContent({ post: { title: 'T', slug: 't', post: '<p>x</p>' } });
  const match = html.match(/function getCodeText\(block\) \{([\s\S]*?)\n    \}/);
  if (!match) throw new Error('getCodeText not found in the rendered script');
  return new Function('block', match[1]);
}

// A <code> made of text pieces and <br> markers.
function fakeBlock(parts) {
  const make = (items) => ({
    cloneNode: () => make(items.slice()),
    querySelectorAll: () => items
      .map((item, i) => ({ item, i }))
      .filter((x) => x.item === 'BR')
      .map((x) => ({ replaceWith: (text) => { items[x.i] = text; } })),
    get textContent() { return items.filter((i) => i !== 'BR').join(''); },
  });
  const code = make(parts);
  return { querySelector: (sel) => (sel === 'code' ? code : null) };
}

describe('copy button text', () => {
  const getCodeText = getCodeTextFromPage();

  it('turns <br> into newlines', () => {
    expect(getCodeText(fakeBlock(['echo a', 'BR', 'echo b']))).toBe('echo a\necho b');
  });

  it('turns non-breaking spaces into plain spaces', () => {
    expect(getCodeText(fakeBlock(['if true; then', 'BR', '\u00a0\u00a0echo hi', 'BR', 'fi']))).toBe('if true; then\n  echo hi\nfi');
  });
});
