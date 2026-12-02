import { describe, expect, it } from 'vitest';
import {
  cleanHtml,
  decodeHtmlEntities,
  finalizeDescription,
  MAX_DESCRIPTION_CHARS,
  toDisplayText,
} from '../../src/lib/html';

describe('cleanHtml', () => {
  it('removes raw HTML while preserving headings and inline text', () => {
    const result = cleanHtml(
      '<h2>Role</h2><p>Hello <strong>React</strong></p><script>x</script>'
    );

    expect(result).toContain('## Role');
    expect(result).toContain('Hello React');
    expect(result).not.toContain('<p>');
    expect(result).not.toContain('<script>');
  });

  it('strips entity-encoded markup instead of leaving live HTML', () => {
    const result = cleanHtml('&lt;img src=x onerror=alert(1)&gt;');

    expect(result).not.toContain('<img');
    expect(result).not.toContain('onerror');
  });

  it('strips double-encoded markup', () => {
    const result = cleanHtml('&amp;lt;img src=x onerror=alert(1)&amp;gt;');

    expect(result).not.toContain('<img');
    expect(result).not.toContain('onerror');
  });

  it('strips an unclosed tag-like payload', () => {
    const result = cleanHtml('<img src=x onerror=alert(1)');

    expect(result).not.toContain('<img');
  });

  it('preserves harmless less-than text', () => {
    const result = cleanHtml('Candidates need C++ and 5 < 7 years experience.');

    expect(result).toContain('C++');
    expect(result).toContain('5 < 7');
  });
});

describe('decodeHtmlEntities', () => {
  it('decodes named and numeric entities', () => {
    expect(decodeHtmlEntities('&lt;b&gt; &amp; &quot;x&quot; &#39;y&#39;')).toBe(
      '<b> & "x" \'y\''
    );
  });
});

describe('toDisplayText', () => {
  it('removes heading markers for direct client rendering', () => {
    expect(toDisplayText('## About the role\n\nBuild services.')).toBe(
      'About the role\n\nBuild services.'
    );
  });

  it('strips markup and returns null for empty content', () => {
    expect(toDisplayText('&lt;img src=x onerror=alert(1)&gt;')).toBeNull();
    expect(toDisplayText(null)).toBeNull();
  });
});

describe('finalizeDescription', () => {
  it('removes trailing apply and privacy boilerplate', () => {
    expect(
      finalizeDescription('Build backend services.\n\nApply for this position')
    ).toBe('Build backend services.');

    expect(
      finalizeDescription('Build backend services.\n\nPlease see our Privacy Policy')
    ).toBe('Build backend services.');
  });

  it('caps very long descriptions at a sentence boundary', () => {
    const text = `${'A sentence. '.repeat(2000)}END`;
    const result = finalizeDescription(text);

    expect(result.length).toBeLessThanOrEqual(MAX_DESCRIPTION_CHARS);
    expect(result.endsWith('.')).toBe(true);
  });

  it('collapses extra spaces and blank lines', () => {
    expect(finalizeDescription('  A   B \n\n\n\n C  ')).toBe('A B\n\nC');
    expect(finalizeDescription('A\t\tB')).toBe('A B');
  });
});
