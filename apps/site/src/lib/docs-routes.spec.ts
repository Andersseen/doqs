import '@angular/compiler'; // the partially compiled Doqs package needs the JIT facade outside a bundler
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { doqPaths } from '../doq.paths.ts';
import { docsPages, docsRoutes } from './docs-routes.ts';
import { buildLlms } from './llms.ts';
import { renderSocialImage, wrap } from './social-image/social-image.ts';

describe('UNIT-090 official documentation routes', () => {
  it('lists the index and every Markdown file by Doqs\'s own URL rule, honouring custom slugs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'doq-site-docs-'));
    try {
      await mkdir(join(root, 'docs/guides'), { recursive: true });
      await writeFile(join(root, 'docs/start.md'), '---\ntitle: Start\n---\n');
      await writeFile(join(root, 'docs/guides/index.md'), '---\ntitle: Guides\n---\n');
      await writeFile(join(root, 'docs/guides/setup.md'), '---\ntitle: Setup\nslug: how/to-setup\n---\n');
      expect(docsRoutes(doqPaths, root)).toEqual(['/docs', '/docs/guides', '/docs/how/to-setup', '/docs/start']);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('matches the pages that exist in the site content', () => {
    const routes = docsRoutes(doqPaths, join(import.meta.dirname, '../content'));
    expect(routes).toContain('/docs');
    expect(routes).toContain('/docs/getting-started');
    expect(routes).toContain('/docs/guides/rich-markdown');
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.length).toBeGreaterThanOrEqual(15);
  });
});

describe('UNIT-190 llms.txt and social images', () => {
  const pages = docsPages(doqPaths, join(import.meta.dirname, '../content'));

  it('lists every documentation page once, below its group, with its description', () => {
    const text = buildLlms('https://docs.example.com', pages);
    expect(text).toMatch(/^# Doqs\n\n> /);
    expect(text).toContain('## Start here\n\n- [Getting started](https://docs.example.com/docs/getting-started): ');
    const links = [...text.matchAll(/\((https:\/\/docs\.example\.com\/docs\/[^)]+)\)/g)].map((match) => match[1]!);
    expect(links.map((link) => new URL(link).pathname).sort()).toEqual(docsRoutes(doqPaths, join(import.meta.dirname, '../content')).filter((route) => route !== '/docs'));
    expect(new Set(links).size).toBe(links.length);
  });

  it('draws a card of the declared size, the same every time', () => {
    const card = { title: 'Setup <b> & more', description: 'How to start.', section: 'Guides', address: 'docs.example.com/docs/setup' };
    const image = renderSocialImage(card);
    expect(image.subarray(1, 4).toString()).toBe('PNG');
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(renderSocialImage(card).equals(image)).toBe(true);
  });

  it('fits every real title, and ends a text that is too long with an ellipsis', () => {
    for (const page of pages) expect(wrap(page.title, 62, 'font-weight="700"', 3).complete, page.title).toBe(true);
    const { lines, complete } = wrap('word '.repeat(80).trim(), 60, 'font-weight="700"', 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/word…$/);
    expect(complete).toBe(false);
  });
});
