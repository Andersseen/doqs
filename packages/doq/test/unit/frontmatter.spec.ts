import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changedFrontmatterValues as cliChanges, frontmatterProblem as cliProblem } from '../../bin/cli/frontmatter.mjs';
import { runDoctor } from '../../bin/cli/doctor.mjs';
import { changedFrontmatterValues, frontmatterProblem } from '../../config/src/lib/doq-build-files';
import { normalizeDoqDocument } from '../../config/src/lib/doq-document';
import { doqPrerenderRoutes } from '../../config/src/lib/doq-paths';

// The reader Analog uses, as an application has it installed.
const site = join(import.meta.dirname, '../../../../apps/site');
const frontMatter = createRequire(join(site, 'package.json'))('front-matter') as (text: string) => { attributes: Record<string, unknown> };
const page = (...lines: string[]) => `---\n${lines.join('\n')}\n---\n\nText.\n`;

describe('UNIT-186 frontmatter that YAML rejects or changes', () => {
  it.each([
    ['a colon', page('description: x', 'title: Guía: primeros pasos'), 3, 'Write: title: "Guía: primeros pasos"'],
    ['an at sign', page('title: @doqs/analog'), 2, 'Write: title: "@doqs/analog"'],
    ['a colon before another key', page('title: Guide: one', 'order: 2'), 2, 'Write: title: "Guide: one"'],
    ['Windows line endings', page('order: 1', 'title: @doqs/analog').replace(/\n/g, '\r\n'), 3, 'Write: title: "@doqs/analog"'],
    ['double quotes in the value', page('title: Say: "hi"'), 2, `Write: title: 'Say: "hi"'`],
    ['a list that is not closed', page('title: ok', 'tags: [a, b'), 3, 'Write: tags: "[a, b"'],
  ])('explains %s, with the line in the file', (_name, text, line, cure) => {
    const problem = frontmatterProblem(text, frontMatter);
    expect(problem?.line).toBe(line);
    expect(problem?.message).toContain(cure);
    // What the message says to write is accepted.
    expect(frontMatter(text.replace(/\r/g, '').split('\n').map((row, index) => (index === line - 1 ? cure.slice('Write: '.length) : row)).join('\n')).attributes).toBeTruthy();
  });

  it('gives the reason of YAML when quotes are not the cure', () => {
    const problem = frontmatterProblem(page('title: "never closed', 'order: 1'), frontMatter);
    expect(problem?.message).not.toContain('Write:');
    expect(problem?.message).toBeTruthy();
  });

  it('reports only the values that YAML changed', () => {
    const text = page('title: 1.10', 'description: 2026-03-01', 'group: 2026', 'slug: 0x10', 'order: 1.10');
    expect(changedFrontmatterValues(text, frontMatter(text).attributes).map(({ line, key, written, read }) => [line, key, written, read])).toEqual([
      [2, 'title', '1.10', '1.1'],
      [5, 'slug', '0x10', '16'],
    ]);
    const quoted = page('title: "1.10"', 'description: plain # note');
    expect(changedFrontmatterValues(quoted, frontMatter(quoted).attributes)).toEqual([]);
  });

  it('has the same rules in the build and in doq doctor', () => {
    const texts = [
      'No frontmatter.', page('title: ok'), page('title: a: b', 'order: 1'), page('title: @x'), page('title: "open'), page('title: 1.10 # v'),
      page('slug: 2026-03-01T10:00:00Z'), page('title: *x'), page('title: `x`'), page("title: It's: a", 'group: 007'), page('a: 1', ' b: 2'), page('title: C:\\x: y'),
    ];
    for (const text of texts) {
      const problem = frontmatterProblem(text, frontMatter);
      expect(cliProblem(text, frontMatter)).toEqual(problem);
      if (problem) continue;
      const { attributes } = frontMatter(text);
      expect(cliChanges(text, attributes)).toEqual(changedFrontmatterValues(text, attributes));
    }
  });
});

describe('UNIT-187 order and slug as people write them', () => {
  const doc = (attributes: object) => normalizeDoqDocument({ filename: '/src/content/docs/a.md', attributes }, 'docs', '/docs');
  it.each([['1', 1], [' 2.5 ', 2.5], ['', 100], ['first', 100], [null, 100], [true, 100]])('reads order %j as %d', (order, expected) => {
    expect(doc({ order })?.order).toBe(expected);
  });

  const route = (file: object) => {
    const content = doqPrerenderRoutes({ contentDirectory: 'docs' })[1];
    if (typeof content === 'string') throw new Error('expected a content route');
    return content.transform(file as never);
  };
  it('accepts a number as slug in both places, and names the file for anything else', () => {
    expect(doc({ slug: 2026 })?.routePath).toBe('/docs/2026');
    expect(route({ name: 'a', extension: 'md', attributes: { slug: 2026 } })).toBe('/docs/2026');
    for (const slug of [new Date(), ['a'], true]) {
      expect(() => doc({ slug })).toThrow(/"slug" must be text in .*a\.md/);
      expect(() => route({ name: 'a', extension: 'md', attributes: { slug } })).toThrow(/"slug" must be text in .*a/);
    }
    expect(() => doc({ slug: null })).toThrow(/invalid empty slug in .*a\.md/);
  });

  it('gives no route to a file that is not Markdown', () => {
    expect(route({ name: 'diagram', extension: 'png', attributes: {} })).toBeFalsy();
    expect(route({ name: 'diagram', extension: 'md', attributes: {} })).toBe('/docs/diagram');
  });
});

describe('UNIT-188 the build and doctor read a real folder', () => {
  let root: string;
  const write = async (path: string, text: string) => {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  };
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'doq-frontmatter-'));
    await write('package.json', JSON.stringify({ name: 'app' }));
    await write('src/doq.paths.ts', "export const doqPaths = { contentDirectory: 'docs', basePath: '/docs' };\n");
    await write('vite.config.ts', 'analog({ prerender: { routes: async () => doqPrerenderRoutes(doqPaths) } });\n');
    await mkdir(join(root, 'node_modules'));
    await symlink(join(site, 'node_modules/front-matter'), join(root, 'node_modules/front-matter'), 'junction');
    vi.spyOn(process, 'cwd').mockReturnValue(root);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });
  const doctor = async () => (await runDoctor({ command: 'doctor', dir: root, json: false, srcDir: 'src', build: false, strict: false })).findings;
  const found = async (id: string) => (await doctor()).find((item: { id: string }) => item.id === id);

  it('stops with every file, its line and the cure', async () => {
    await write('src/content/docs/a.md', page('title: @doqs/analog'));
    await write('src/content/docs/guides/b.md', page('order: 1', 'title: Guide: b'));
    await write('src/content/docs/c.md', page('title: Fine'));
    let message = '';
    try { doqPrerenderRoutes({ contentDirectory: 'docs' }); } catch (error) { message = (error as Error).message; }
    expect(message).toContain('the frontmatter of 2 pages cannot be read');
    expect(message).toContain('src/content/docs/a.md:2: "title: @doqs/analog" needs quotes');
    expect(message).toContain('src/content/docs/guides/b.md:3: "title: Guide: b" needs quotes');
    expect(await found('content.yaml')).toMatchObject({ status: 'FAIL', path: 'src/content/docs/a.md' });
  });

  it('warns once about a value that YAML changes, and goes on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await write('src/content/docs/v.md', page('title: 1.10'));
    doqPrerenderRoutes({ contentDirectory: 'docs' });
    doqPrerenderRoutes({ contentDirectory: 'docs' });
    expect(warn.mock.calls).toEqual([['Doq: src/content/docs/v.md:2: YAML reads "title: 1.10" as 1.1. Write title: "1.10" to keep it as it is.']]);
    expect(await found('content.changed-values')).toMatchObject({ status: 'WARN', path: 'src/content/docs/v.md' });
  });

  it('doctor says UNKNOWN instead of guessing when the reader is not installed', async () => {
    await rm(join(root, 'node_modules/front-matter'));
    await write('src/content/docs/a.md', page('title: @doqs/analog'));
    // In its own process: pnpm starts this one with a NODE_PATH that reaches every package of the workspace.
    const { stdout } = spawnSync(process.execPath, [join(import.meta.dirname, '../../bin/doq.mjs'), 'doctor', '--dir', root, '--json'], { encoding: 'utf8', env: { ...process.env, NODE_PATH: '' } });
    expect(JSON.parse(stdout).findings.find((item: { id: string }) => item.id === 'content.yaml')).toMatchObject({ status: 'UNKNOWN' });
  });

  it('doctor checks relative images and links without an extension', async () => {
    await write('src/content/docs/b.md', page('title: B', 'slug: start/custom'));
    await write('src/content/docs/guides/index.md', page('title: Guides'));
    await write('src/content/docs/ok.png', '');
    await write('src/content/docs/a.md', `${page('title: A')}[b](./b) [slug](start/custom#x) [folder](./guides) [index](./) [pdf](./x.pdf) ![ok](./ok.png)\n\n\`![code](./no.png)\`\n`);
    expect(await found('content.links')).toMatchObject({ status: 'PASS' });
    expect(await found('content.images')).toMatchObject({ status: 'PASS' });
    expect(await found('setup.content-images')).toMatchObject({ status: 'WARN' });
    await write('src/content/docs/guides/c.md', `${page('title: C')}[gone](./gone) ![gone](./gone.png)\n`);
    await write('vite.config.ts', 'analog({ prerender: { routes: async () => doqPrerenderRoutes(doqPaths) } }); doqContentImages();\n');
    expect(await found('content.links')).toMatchObject({ status: 'WARN', found: 'src/content/docs/guides/c.md (./gone)' });
    expect(await found('content.images')).toMatchObject({ status: 'WARN', found: 'src/content/docs/guides/c.md (./gone.png)' });
    expect(await found('setup.content-images')).toMatchObject({ status: 'PASS' });
  });
});
