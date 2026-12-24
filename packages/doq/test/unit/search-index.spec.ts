import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { indexDoqSearch } from '../../bin/search-index.mjs';
import { MANIFEST } from '../../bin/search-output.mjs';

let site: string;
beforeEach(async () => {
  site = await mkdtemp(join(tmpdir(), 'doq-index-'));
});
afterEach(async () => {
  await rm(site, { recursive: true, force: true });
});

const page = (body: string, attributes = '') =>
  `<!doctype html><html lang="en"><head><title>t</title></head><body><header>Host header zebra</header><main>${body}</main></body></html>${attributes}`;

async function write(path: string, html: string) {
  await mkdir(join(site, path, '..'), { recursive: true });
  await writeFile(join(site, path), html);
}

describe('UNIT-014 indexDoqSearch', () => {
  it('requires an existing prerendered site and a valid output directory', async () => {
    await expect(indexDoqSearch({ siteDir: '' })).rejects.toThrow(/siteDir is required/);
    await expect(indexDoqSearch({ siteDir: join(site, 'missing') })).rejects.toThrow(/no index.html/);
    await write('index.html', page('<h1>Home</h1>'));
    await expect(indexDoqSearch({ siteDir: site, outputDir: '../outside' })).rejects.toThrow(/inside the site directory/);
    await expect(indexDoqSearch({ siteDir: site, outputDir: '.' })).rejects.toThrow(/inside the site directory/);
  });

  it('fails clearly when no page carries Doq documentation content', async () => {
    await write('index.html', page('<h1>Home</h1><p>just a landing page</p>'));
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/no documentation pages were found/);
  });

  it('indexes only data-pagefind-body content, honors ignores, and writes a lean bundle', async () => {
    await write('index.html', page('<h1>Landing</h1><p>landing only phrase</p>'));
    await write(
      'docs/onboarding/first-application/index.html',
      page(
        '<article data-pagefind-body><div data-pagefind-ignore><nav>sidebar quokka</nav></div><h1>Getting started</h1><h2 id="create">Create</h2><p>unique body phrase narwhal</p><aside data-pagefind-ignore>toc walrus</aside></article>',
      ),
    );
    const result = await indexDoqSearch({ siteDir: site });
    expect(result.pageCount).toBe(1);
    expect(result.outputPath).toBe(join(site, 'pagefind'));
    const files = await readdir(join(site, 'pagefind'));
    expect(files).toContain('pagefind.js');
    expect(files).toContain('pagefind-entry.json');
    expect(files.filter((file) => /ui|highlight/.test(file))).toEqual([]);
    const entry = JSON.parse(await readFile(join(site, 'pagefind/pagefind-entry.json'), 'utf8'));
    expect(entry.languages.en.page_count).toBe(1);

    // The ignored and host text never reached the index: only fragment files hold page text.
    const fragments = await readdir(join(site, 'pagefind/fragment'));
    expect(fragments.length).toBe(1);
  });

  const documentation = async () => {
    await write('index.html', page('<h1>Home</h1>'));
    await write('docs/a/index.html', page('<article data-pagefind-body><h1>A</h1><p>first</p></article>'));
  };
  const read = (path: string) => readFile(join(site, path), 'utf8');
  /** Every file below the output with its content, to prove a refused or failed run changed nothing. */
  const snapshot = async (dir = 'pagefind') => {
    const entries = await readdir(join(site, dir), { recursive: true, withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
    return Promise.all(files.sort().map(async (file) => [file, (await readFile(file)).toString('base64')]));
  };
  const leftovers = async () => (await readdir(dirname(site))).filter((name) => name.startsWith(`.doq-search-staging-${basename(site)}-`));

  it('uses an empty output directory and can regenerate its own bundle repeatedly', async () => {
    await documentation();
    await mkdir(join(site, 'pagefind'));
    await indexDoqSearch({ siteDir: site });
    const manifest = JSON.parse(await read(`pagefind/${MANIFEST}`));
    expect(manifest.generator).toBe('@doqs/analog/search-index');
    expect(Object.keys(manifest.files)).toContain('pagefind.js');
    await write('docs/b/index.html', page('<article data-pagefind-body><h1>B</h1><p>second</p></article>'));
    expect((await indexDoqSearch({ siteDir: site })).pageCount).toBe(2);
    expect((await indexDoqSearch({ siteDir: site })).pageCount).toBe(2);
    expect(await leftovers()).toEqual([]);
  });

  it('never deletes an unrelated file (audit reproduction F1)', async () => {
    await documentation();
    await write('pagefind/other.txt', 'mine');
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/refusing to replace .*other\.txt.*Nothing was changed/s);
    await expect(indexDoqSearch({ siteDir: site, migrateLegacy: true })).rejects.toThrow(/other\.txt/);
    expect(await read('pagefind/other.txt')).toBe('mine');
    expect(await readdir(join(site, 'pagefind'))).toEqual(['other.txt']);
    expect(await leftovers()).toEqual([]);
  });

  it('refuses an owned bundle that gained, changed or nested foreign content', async () => {
    await documentation();
    await indexDoqSearch({ siteDir: site });
    for (const [path, content] of [['pagefind/notes.md', 'x'], ['pagefind/fragment/mine.pf_fragment', 'x'], ['pagefind/pagefind.js', 'edited']] as const) {
      const original = await readFile(join(site, path)).catch(() => undefined);
      await write(path, content);
      const before = await snapshot();
      await expect(indexDoqSearch({ siteDir: site }), path).rejects.toThrow(/did not write, or that changed/);
      expect(await snapshot()).toEqual(before);
      if (original) await writeFile(join(site, path), original);
      else await rm(join(site, path));
    }
    await mkdir(join(site, 'pagefind/keep-me'));
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/keep-me\//);
    await rm(join(site, 'pagefind/keep-me'), { recursive: true });
    await writeFile(join(site, `pagefind/${MANIFEST}`), '{');
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/not a manifest this version wrote/);
  });

  it('replaces a legacy bundle only through the explicit migration', async () => {
    await documentation();
    await indexDoqSearch({ siteDir: site });
    await rm(join(site, `pagefind/${MANIFEST}`));
    const before = await snapshot();
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/--migrate-legacy/);
    expect(await snapshot()).toEqual(before);
    await write('pagefind/other.txt', 'mine');
    await expect(indexDoqSearch({ siteDir: site, migrateLegacy: true })).rejects.toThrow(/other\.txt/);
    await rm(join(site, 'pagefind/other.txt'));
    await indexDoqSearch({ siteDir: site, migrateLegacy: true });
    expect(await readdir(join(site, 'pagefind'))).toContain(MANIFEST);
  });

  it('supports a nested output directory and rejects traversal, absolute paths and files', async () => {
    await documentation();
    const result = await indexDoqSearch({ siteDir: site, outputDir: 'assets/search' });
    expect(result.outputPath).toBe(join(site, 'assets/search'));
    expect(await readdir(result.outputPath)).toContain('pagefind.js');
    for (const outputDir of ['a/../..', '../x', tmpdir()]) await expect(indexDoqSearch({ siteDir: site, outputDir })).rejects.toThrow(/inside the site directory/);
    await write('pagefind', 'a file');
    await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/not a directory/);
    expect(await read('pagefind')).toBe('a file');
  });

  it('refuses a symlinked or junctioned output directory or parent', async () => {
    await documentation();
    const outside = await mkdtemp(join(tmpdir(), 'doq-index-outside-'));
    try {
      await symlink(outside, join(site, 'pagefind'), 'junction');
      await expect(indexDoqSearch({ siteDir: site })).rejects.toThrow(/symbolic link or junction/);
      await symlink(outside, join(site, 'assets'), 'junction');
      await expect(indexDoqSearch({ siteDir: site, outputDir: 'assets/search' })).rejects.toThrow(/symbolic link or junction/);
      expect(await readdir(outside)).toEqual([]);
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('reports a stale staging directory and leaves it alone', async () => {
    await documentation();
    const stale = join(dirname(site), `.doq-search-staging-${basename(site)}-stale`);
    await mkdir(join(stale, 'previous'), { recursive: true });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await indexDoqSearch({ siteDir: site });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('interrupted run'));
      expect(await readdir(stale)).toEqual(['previous']);
    } finally {
      warn.mockRestore();
      await rm(stale, { recursive: true, force: true });
    }
  });

  /** A stand-in `pagefind` package resolved from `cwd`, failing at a chosen step. */
  async function fakePagefind(step: 'create' | 'add' | 'write' | 'throw' | 'empty' | 'incomplete' | 'malformed' | 'late') {
    const cwd = await mkdtemp(join(tmpdir(), 'doq-fake-pagefind-'));
    const pkg = join(cwd, 'node_modules/pagefind');
    await mkdir(pkg, { recursive: true });
    await writeFile(join(pkg, 'package.json'), JSON.stringify({ type: 'module', exports: { '.': { import: './index.js' } } }));
    await writeFile(
      join(pkg, 'index.js'),
      `import { mkdir, writeFile } from 'node:fs/promises';
const step = ${JSON.stringify(step)};
export const close = async () => {};
export const createIndex = async () => step === 'create' ? { errors: ['create failed'] } : { errors: [], index: {
  deleteIndex: async () => {},
  addDirectory: async () => ({ errors: step === 'add' ? ['add failed'] : [] }),
  // Like the real service, answers before the files are on disk: they are still empty when it returns.
  writeFiles: async ({ outputPath }) => {
    await mkdir(outputPath, { recursive: true });
    await writeFile(outputPath + '/pagefind.js', '');
    await writeFile(outputPath + '/pagefind-entry.json', '');
    return { errors: [] };
  },
  getFiles: async () => {
    if (step === 'throw') return { errors: [], files: [{ path: 'partial', content: Buffer.from('x') }, { path: 'pagefind.js', get content() { throw new Error('disk full'); } }] };
    const entry = step === 'malformed' ? '{' : JSON.stringify({ languages: { en: { page_count: step === 'empty' ? 0 : 1 } } });
    const files = [{ path: 'pagefind-entry.json', content: Buffer.from(entry) }, { path: 'fragment/en.pf_fragment', content: Buffer.from('fragment') }];
    if (step !== 'incomplete') files.push({ path: 'pagefind.js', content: Buffer.from('x') });
    return { errors: step === 'write' ? ['write failed'] : [], files };
  },
} };\n`,
    );
    return cwd;
  }

  it('publishes complete files even when Pagefind answers before its own writes finish', async () => {
    await documentation();
    const cwd = await fakePagefind('late');
    try {
      await expect(indexDoqSearch({ siteDir: site, cwd })).resolves.toMatchObject({ pageCount: 1 });
      expect(await readFile(join(site, 'pagefind/fragment/en.pf_fragment'), 'utf8')).toBe('fragment');
      expect(await readFile(join(site, 'pagefind/pagefind.js'), 'utf8')).toBe('x');
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it.each([
    ['create', /create failed/],
    ['add', /add failed/],
    ['write', /write failed/],
    ['throw', /disk full/],
    ['empty', /kept no pages/],
    ['incomplete', /incomplete bundle/],
    ['malformed', /incomplete bundle/],
  ] as const)('keeps the working index when generation fails (%s)', async (step, message) => {
    await documentation();
    await indexDoqSearch({ siteDir: site });
    const before = await snapshot();
    const cwd = await fakePagefind(step);
    try {
      await expect(indexDoqSearch({ siteDir: site, cwd })).rejects.toThrow(message);
      expect(await snapshot()).toEqual(before);
      expect(await leftovers()).toEqual([]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});
