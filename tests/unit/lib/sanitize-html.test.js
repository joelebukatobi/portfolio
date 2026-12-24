import { describe, it, expect } from 'vitest';
import { sanitizeHtml } from '../../../src/utils/validators.js';

describe('sanitizeHtml', () => {
  it('strips script tags and event handlers', () => {
    const dirty = '<p onclick="alert(1)">Hi</p><script>alert(2)</script>';
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain('<p');
    expect(clean).toContain('Hi');
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('alert');
  });

  it('neutralizes javascript: URLs', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).not.toMatch(/javascript:/i);
  });

  it('strips iframes', () => {
    expect(sanitizeHtml('<iframe src="https://evil.test"></iframe><p>ok</p>')).toBe('<p>ok</p>');
  });

  it('strips event handlers in every attribute form', () => {
    expect(sanitizeHtml('<img src=x onerror="alert(1)">')).toBe('<img src=x>');
    expect(sanitizeHtml("<p onmouseover='alert(1)'>x</p>")).toBe('<p>x</p>');
    expect(sanitizeHtml('<img src=x onerror=alert(1)>')).toBe('<img src=x>');
    expect(sanitizeHtml('<img/onerror=alert(1)>')).not.toMatch(/onerror/);
  });

  it('leaves text and code alone, even when it contains "on...=" outside a tag', () => {
    const snippet = '<p><code>response=$(curl -sS "$URL")<br>CONFIG=prod<br>environment=staging</code></p>';
    expect(sanitizeHtml(snippet)).toBe(snippet);
  });
});
