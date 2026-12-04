import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { indexDoqSearch } from '../../bin/search-index.mjs';

// Only the final "new bundle into place" rename fails; every other filesystem call is real.
const failure = vi.hoisted(() => ({ active: false }));
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    rename: async (from: string, to: string) => {
      if (failure.active && from.endsWith('bundle')) throw Object.assign(new Error('EPERM: rename refused'), { code: 'EPERM' });
      return actual.rename(from, to);
    },
  };
});

let root = '';
afterEach(async () => {
  failure.active = false;
  await rm(root, { recursive: true, force: true });
});

describe('UNIT-250 replacement rollback', () => {
  it('restores the previous index when moving the new one into place fails', async () => {
    root = await mkdtemp(join(tmpdir(), 'doq-index-replace-'));
    const site = join(root, 'public');
    await mkdir(join(site, 'docs'), { recursive: true });
    await writeFile(join(site, 'index.html'), '<html><body>home</body></html>');
    await writeFile(join(site, 'docs/index.html'), '<html lang="en"><body><article data-pagefind-body><h1>A</h1><p>text</p></article></body></html>');
    await indexDoqSearch({ siteDir: site });
    const before = await readFile(join(site, 'pagefind/pagefind-entry.json'), 'utf8');
    const files = await readdir(join(site, 'pagefind'));
    failure.active = true;
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/rename refused/);
    expect(await readdir(join(site, 'pagefind'))).toEqual(files);
    expect(await readFile(join(site, 'pagefind/pagefind-entry.json'), 'utf8')).toBe(before);
    expect(await readdir(root)).toEqual(['public']);
  });
});
