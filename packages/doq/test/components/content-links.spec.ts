import { screen } from '@testing-library/angular';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeDoc } from './content-state';
import { renderDocs } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Only what Doqs reports; the test environment logs its own warnings. */
const reported = (warn: { mock: { calls: unknown[][] } }) => warn.mock.calls.map(([message]) => String(message)).filter(message => message.startsWith('Doq:'));
const link = (name: string) => screen.findByRole('link', { name }).then(node => node.getAttribute('href'));
const page = (source: string, body = '', extra: Partial<FakeDoc> = {}): FakeDoc => ({ source, body, attributes: { title: `Title of ${source}`, ...extra.attributes }, directory: extra.directory });

describe('COMP-151 links between Markdown files', () => {
  const docs = [
    page('introduction'),
    page('guides/install', '<p><a href="../introduction.md">parent</a> <a href="./theming.md?tab=css&amp;x=1#colors">anchor</a> <a title="a > b" href="renamed.md">slug</a> <a href="../reference/index.md">folder</a> <a href="./caf%C3%A9.md">accent</a></p>'),
    page('guides/theming'),
    page('guides/renamed', '', { attributes: { slug: 'start/custom' } }),
    page('guides/café'),
    page('reference/index'),
  ];

  it('point to the public URL, with slugs, index folders, queries and anchors', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderDocs({ docs, url: '/docs/guides/install' });
    expect(await link('parent')).toBe('/docs/introduction');
    expect(await link('anchor')).toBe('/docs/guides/theming?tab=css&x=1#colors');
    expect(await link('slug')).toBe('/docs/start/custom');
    expect(await link('folder')).toBe('/docs/reference');
    expect(decodeURI((await link('accent'))!)).toBe('/docs/guides/café');
    expect(reported(warn)).toEqual([]);
  });

  it('work without the extension: a file, a folder, a public slug and the index', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const body = '<p><a href="./theming#colors">file</a> <a href="../reference">folder</a> <a href="../start/custom">slug</a> <a href="../">index</a> <a href="./gone">gone</a> <a href="./report.pdf">pdf</a></p>';
    await renderDocs({ docs: [page('guides/a', body), ...docs.slice(2)], url: '/docs/guides/a' });
    expect(await link('file')).toBe('/docs/guides/theming#colors');
    expect(await link('folder')).toBe('/docs/reference');
    expect(await link('slug')).toBe('/docs/start/custom');
    expect(await link('index')).toBe('/docs');
    expect(await link('gone')).toBe('./gone');
    expect(await link('pdf')).toBe('./report.pdf');
    expect(reported(warn)).toEqual(['Doq: broken link to "./gone" in src/content/docs/guides/a.md: no such document.']);
  });

  it('work from a page with its own slug and in documentation mounted at the root', async () => {
    const body = '<p><a href="./theming.md">sibling</a></p>';
    await renderDocs({ docs: [page('guides/moved', body, { attributes: { slug: 'elsewhere' } }), page('guides/theming')], url: '/elsewhere', config: { basePath: '/' } });
    expect(await link('sibling')).toBe('/guides/theming');
  });

  it('leave URLs, absolute paths, anchors and code alone', async () => {
    const body = '<p><a href="https://example.dev/a.md">site</a> <a href="/llms.md">file</a> <a href="#x.md">hash</a> <code>&lt;a href="./theming.md"&gt;</code></p>';
    await renderDocs({ docs: [page('guides/a', body), page('guides/theming')], url: '/docs/guides/a' });
    expect(await link('site')).toBe('https://example.dev/a.md');
    expect(await link('file')).toBe('/llms.md');
    expect(await link('hash')).toBe('#x.md');
    expect(screen.getByText('<a href="./theming.md">')).toBeTruthy();
  });

  it('warn with the file and the target when the document does not exist, and keep the page', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderDocs({ docs: [page('guides/a', '<p><a href="./gone.md">gone</a> <a href="../../../README.md">out</a></p>')], url: '/docs/guides/a' });
    expect(await link('gone')).toBe('./gone.md');
    expect(reported(warn)).toEqual([
      'Doq: broken link to "./gone.md" in src/content/docs/guides/a.md: no such document.',
      'Doq: broken link to "../../../README.md" in src/content/docs/guides/a.md: no such document.',
    ]);
  });

  describe('with versions and languages', () => {
    const body = '<p><a href="./b.md">next</a> <a href="../docs/a.md">current</a></p>';
    const tree = [
      page('a', '<p><a href="./b.md">next</a></p>'), page('b'),
      page('a', body, { directory: 'docs-v1' }), page('b', '', { directory: 'docs-v1' }),
      page('a', '<p><a href="./b.md">next</a> <a href="./only-english.md">untranslated</a></p>', { directory: 'docs-es' }), page('b', '', { directory: 'docs-es' }),
      page('only-english'),
    ];
    const config = (fallback: 'none' | 'default-locale') => ({
      versioning: { current: { id: 'latest', label: 'Latest' }, archives: [{ id: '1', label: 'v1', contentDirectory: 'docs-v1' }] },
      i18n: { defaultLocale: 'en', fallback, locales: [{ id: 'en', label: 'English' }, { id: 'es', label: 'Español', contentDirectory: 'docs-es' }] },
    });

    it('stay in the version of the page, and can name another one', async () => {
      await renderDocs({ docs: tree, url: '/docs/v/1/a', config: config('none') });
      expect(await link('next')).toBe('/docs/v/1/b');
      expect(await link('current')).toBe('/docs/a');
    });

    it('stay in the language of the page, and use the original only when that fallback is on', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const view = await renderDocs({ docs: tree, url: '/es/docs/a', config: config('default-locale') });
      expect(await link('next')).toBe('/es/docs/b');
      expect(await link('untranslated')).toBe('/docs/only-english');
      expect(reported(warn)).toEqual([]);
      view.fixture.destroy();
    });

    it('warn about a page that is not translated when there is no fallback', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      await renderDocs({ docs: tree, url: '/es/docs/a', config: config('none') });
      expect(await link('next')).toBe('/es/docs/b');
      expect(reported(warn)).toEqual(['Doq: broken link to "./only-english.md" in src/content/docs-es/a.md: no such document.']);
    });
  });
});
