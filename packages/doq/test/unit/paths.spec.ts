import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { doqPrerenderRoutes, normalizeDoqPaths } from '../../config/src/lib/doq-paths';
import { defineDoqConfig, provideDoq } from '../../config/src/lib/doq-config';

describe('UNIT-001 normalizeDoqPaths', () => {
  it.each([
    [{ contentDirectory: 'docs' }, { contentDirectory: 'docs', basePath: '/docs' }],
    [{ contentDirectory: '/docs/' }, { contentDirectory: 'docs', basePath: '/docs' }],
    [{ contentDirectory: 'guides\\v1' }, { contentDirectory: 'guides/v1', basePath: '/docs' }],
    [{ contentDirectory: 'docs', basePath: 'learn' }, { contentDirectory: 'docs', basePath: '/learn' }],
    [{ contentDirectory: 'docs', basePath: '//a///b/' }, { contentDirectory: 'docs', basePath: '/a/b' }],
    [{ contentDirectory: 'docs', basePath: '/' }, { contentDirectory: 'docs', basePath: '/' }],
    [{ contentDirectory: 'docs', basePath: '///' }, { contentDirectory: 'docs', basePath: '/' }],
  ])('normalizes %j', (input, expected) => {
    expect(normalizeDoqPaths(input)).toEqual(expected);
  });

  it.each([
    ['empty', ''],
    ['only slashes', '///'],
    ['parent traversal', '../secrets'],
    ['nested traversal', 'docs/../../etc'],
    ['dot segment', 'docs/./x'],
    ['windows traversal', 'docs\\..\\x'],
  ])('rejects contentDirectory: %s', (_label, contentDirectory) => {
    expect(() => normalizeDoqPaths({ contentDirectory })).toThrow(/invalid contentDirectory/);
  });

  it.each([[''], ['/..'], ['/docs/../admin'], ['/./docs']])('rejects basePath %j', (basePath) => {
    expect(() => normalizeDoqPaths({ contentDirectory: 'docs', basePath })).toThrow(/invalid basePath/);
  });
});

describe('UNIT-002 doqPrerenderRoutes', () => {
  it('emits the index route and a recursive content directory expansion', () => {
    const [index, content] = doqPrerenderRoutes({ contentDirectory: 'docs', basePath: '/learn' });
    expect(index).toBe('/learn');
    expect(content).toMatchObject({ contentDir: 'src/content/docs', recursive: true });
  });

  it('maps content files to canonical and custom-slug URLs through the shared base path', () => {
    const content = doqPrerenderRoutes({ contentDirectory: 'docs', basePath: '/learn' })[1];
    if (typeof content === 'string') throw new Error('expected a content route');
    expect(content.transform({ name: 'install', relativePath: 'guides' })).toBe('/learn/guides/install');
    expect(content.transform({ name: 'x', relativePath: 'guides', attributes: { slug: 'start-here' } })).toBe('/learn/start-here');
  });

  it.each([
    ['instalación', undefined],
    ['instalación'.normalize('NFD'), undefined],
    ['quick', 'instalación'.normalize('NFD')],
  ])('gives one URL to both spellings of an accent (%s, slug %s)', (name, slug) => {
    const content = doqPrerenderRoutes({ contentDirectory: 'docs' })[1];
    if (typeof content === 'string') throw new Error('expected a content route');
    expect(content.transform({ name, attributes: { slug } })).toBe('/docs/instalación'.normalize('NFC'));
  });

  describe('with an archived version', () => {
    const paths = { contentDirectory: 'docs', versioning: { current: { id: 'latest' }, archives: [{ id: '1.3', contentDirectory: 'docs-v1-3' }] } };
    let root: string;
    const write = async (file: string) => {
      await mkdir(join(root, 'src/content', file, '..'), { recursive: true });
      await writeFile(join(root, 'src/content', file), '');
    };
    beforeEach(async () => {
      root = await mkdtemp(join(tmpdir(), 'doq-paths-'));
      vi.spyOn(process, 'cwd').mockReturnValue(root);
    });
    afterEach(async () => {
      vi.restoreAllMocks();
      await rm(root, { recursive: true, force: true });
    });

    it('stops the build when the archive has no Markdown, naming the version and the folder', async () => {
      await write('docs/a.md');
      const message = 'Doq: version "1.3" has no Markdown documents in src/content/docs-v1-3. Add its files, or remove the version from "versioning.archives".';
      expect(() => doqPrerenderRoutes(paths)).toThrow(message);
      await write('docs-v1-3/notes.txt');
      expect(() => doqPrerenderRoutes(paths)).toThrow(message);
      await write('docs-v1-3/guides/a.md');
      expect(doqPrerenderRoutes(paths)).toHaveLength(4);
    });

    it('does not judge an archive when the documentation is not below the working directory', () => {
      expect(doqPrerenderRoutes(paths)).toHaveLength(4);
    });
  });

  it('rejects invalid paths before producing any route', () => {
    expect(() => doqPrerenderRoutes({ contentDirectory: '../x' })).toThrow();
  });
});

describe('UNIT-003 configuration defaults', () => {
  it('defineDoqConfig returns normalized paths and keeps other options', () => {
    expect(defineDoqConfig({ contentDirectory: '/docs/', sidebar: 'right' })).toMatchObject({
      contentDirectory: 'docs',
      basePath: '/docs',
      sidebar: 'right',
    });
  });

  it('defineDoqConfig rejects invalid paths', () => {
    expect(() => defineDoqConfig({ contentDirectory: '' })).toThrow(/invalid contentDirectory/);
  });

  it('provideDoq applies documented layout defaults and lets explicit values win', () => {
    const defaults = provideDoq({ contentDirectory: 'docs' }) as { useValue: Record<string, unknown> };
    expect(defaults.useValue).toMatchObject({
      contentWidth: '46rem',
      showTableOfContents: true,
      sidebar: 'left',
      sidebarWidth: '16rem',
      basePath: '/docs',
    });
    const custom = provideDoq({ contentDirectory: 'docs', showTableOfContents: false, sidebar: 'hidden' }) as {
      useValue: Record<string, unknown>;
    };
    expect(custom.useValue).toMatchObject({ showTableOfContents: false, sidebar: 'hidden' });
  });
});

describe('UNIT-051 documentation mounted at the application root', () => {
  it('prerenders the root index and root-level document routes without a double slash', () => {
    const [index, content] = doqPrerenderRoutes({ contentDirectory: 'docs', basePath: '/' });
    expect(index).toBe('/');
    if (typeof content === 'string') throw new Error('expected a content route');
    expect(content.transform({ name: 'getting-started' })).toBe('/getting-started');
    expect(content.transform({ name: 'index', relativePath: 'guides' })).toBe('/guides');
    expect(content.transform({ name: 'a', attributes: { slug: '/ui/button/' } })).toBe('/ui/button');
  });
});
