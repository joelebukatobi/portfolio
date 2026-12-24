import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const scss = readFileSync(
  path.resolve(import.meta.dirname, '../../../scss/app/pages/_article.scss'),
  'utf8',
);

// Post-body links must look like links (orange, underlined), without touching
// links nested in the comments section or other widgets inside the content.
describe('blog post link style', () => {
  const rule = scss.match(/& > p a,[\s\S]*?\n    \{?[^{]*\{([\s\S]*?)\n    \}/);

  it('targets only direct children of the post content', () => {
    expect(scss).toMatch(/& > p a,\s*& > ul a,\s*& > ol a,\s*& > blockquote a/);
    expect(scss).not.toMatch(/^\s*& a \{/m);
  });

  it('makes them orange and underlined', () => {
    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/color: \$color-orange;/);
    expect(rule[1]).toMatch(/text-decoration: underline;/);
  });
});
