import { describe, expect, it } from 'vitest';
import { checkSite, pageProblems, sitemapLocations } from './site-check/lib.ts';

const origin = 'https://x.test';
const head = (route: string, title: string, extra = '') =>
  `<head><title>${title}</title><meta name="description" content="d"><meta property="og:title" content="${title}"><meta property="og:description" content="d"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="d"><meta name="twitter:card" content="summary"><meta property="og:url" content="${origin}${route}"><meta property="og:image" content="${origin}/og.png"><meta name="twitter:image" content="${origin}/og.png"><link rel="canonical" href="${origin}${route}">${extra}</head>`;

describe('UNIT-251 official website expectations', () => {
  it('accepts a complete page and names stale social text, duplicates and a preview claiming a canonical', () => {
    expect(pageProblems('/docs', head('/docs', 'Docs'), false, origin)).toEqual([]);
    const stale = head('/docs', 'Docs').replace('og:title" content="Docs"', 'og:title" content="Home"');
    expect(pageProblems('/docs', stale, false, origin)).toEqual(['/docs: og:title is "Home", the page says "Docs"']);
    const twice = head('/docs', 'Docs', `<link rel="canonical" href="${origin}/">`);
    expect(pageProblems('/docs', twice, false, origin).join()).toMatch(/canonical must be exactly/);
    expect(pageProblems('/docs', head('/docs', 'Docs'), true, undefined).join()).toMatch(/noindex.*no canonical/s);
  });

  it('reads only a well-formed urlset', () => {
    const wrap = (body: string) =>
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
    expect(sitemapLocations(wrap('<url><loc>https://x.test/a&amp;b</loc></url>'))).toEqual(['https://x.test/a&b']);
    expect(sitemapLocations(wrap('<url><loc>a</loc>'))).toBeUndefined();
    expect(sitemapLocations('<!DOCTYPE html><html></html>')).toBeUndefined();
  });

  it('reports the audited failure: every unknown URL answered by the homepage with 200', async () => {
    const result = await checkSite({
      base: 'http://site',
      preview: false,
      origin,
      fetch: async () =>
        new Response(`<!doctype html><html>${head('/', 'Home')}<body><h1>Home</h1></body></html>`, {
          headers: { 'content-type': 'text/html' },
        }),
    });
    expect(result.problems).toContain('/docs/doqs-missing-page-49374: expected 404, got 200');
    expect(result.problems).toContain('/sitemap.xml: 200 text/html');
  });
});

describe('UNIT-256 the build environment reaches the site build', () => {
  it('is declared to Turborepo, which otherwise hides it and reuses a cached build of the other environment', async () => {
    const { readFile } = await import('node:fs/promises');
    const turbo = JSON.parse(await readFile(new URL('../turbo.json', import.meta.url), 'utf8'));
    expect(turbo.tasks['site#build'].env).toEqual(['DOQ_SITE_ENV', 'DOQ_SITE_ORIGIN']);
  });
});
