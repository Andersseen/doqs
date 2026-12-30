import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { doqContentImages } from '../../bin/vite.mjs';

describe('UNIT-189 images stored next to a page', () => {
  let base: string;
  let root: string;
  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), 'doq-images-'));
    root = join(base, 'app');
    await mkdir(join(root, 'src/content/docs/guides'), { recursive: true });
    await writeFile(join(root, 'src/content/docs/photo one.png'), 'pixels');
    await writeFile(join(base, 'secret.png'), 'outside');
  });
  afterEach(() => rm(base, { recursive: true, force: true }));

  const html = (...sources: string[]) => sources.map(source => `<p><img src="${source}" alt="a"></p>`).join('');
  async function transform(code: string, { command = 'build', ssr = false, basePath = '/' } = {}) {
    const plugin = doqContentImages();
    plugin.configResolved({ root, base: basePath, command, build: { assetsDir: 'assets' } });
    const emitted: { fileName: string; source: Buffer }[] = [];
    const warnings: string[] = [];
    const context = { emitFile: (file: never) => emitted.push(file), warn: (message: string) => warnings.push(message), addWatchFile: () => undefined };
    const result = await plugin.transform.call(context, code, join(root, 'src/content/docs/guides/a.md') + '?analog-content-file=true', { ssr });
    return { code: result?.code, emitted, warnings };
  }
  // Analog 3 exports the HTML; Analog 2 exports it after the frontmatter. Both are JSON strings.
  const analog3 = (body: string) => `export default ${JSON.stringify(body)};\nexport const metadata = {};`;
  const analog2 = (body: string) => `export default ${JSON.stringify(`---\ntitle: A\n---\n\n${body}`)}`;

  it.each([['Analog 2', analog2], ['Analog 3', analog3]])('publishes the image and writes the same URL in both builds (%s)', async (_name, module) => {
    const code = module(html('../photo%20one.png', '../photo%20one.png'));
    const client = await transform(code);
    const server = await transform(code, { ssr: true });
    expect(client.emitted).toHaveLength(1);
    expect(client.emitted[0]!.fileName).toMatch(/^assets\/photo one-[0-9a-f]{8}\.png$/);
    expect(String(client.emitted[0]!.source)).toBe('pixels');
    expect(client.code).toBe(code.replaceAll('../photo%20one.png', `/${encodeURI(client.emitted[0]!.fileName)}`));
    expect(server).toMatchObject({ code: client.code, emitted: [] });
  });

  it('honours the base URL, and serves the file itself in development', async () => {
    expect((await transform(analog3(html('../photo%20one.png')), { basePath: '/site/' })).code).toMatch(/src=\\"\/site\/assets\/photo%20one-/);
    const dev = await transform(analog3(html('../photo%20one.png')), { command: 'serve' });
    expect(dev.code).toContain('/src/content/docs/photo%20one.png');
    expect(dev.emitted).toEqual([]);
  });

  it('leaves other sources and escaped code alone', async () => {
    const body = `${html('/logo.png', 'https://example.dev/a.png', 'data:image/png;base64,AA', './notes.txt')}<code>&lt;img src="../photo%20one.png"&gt;</code>`;
    expect(await transform(analog3(body))).toEqual({ code: undefined, emitted: [], warnings: [] });
  });

  it('reports a missing image and one outside the project, and publishes neither', async () => {
    const result = await transform(analog3(html('./gone.png', '../../../../../secret.png')));
    expect(result.emitted).toEqual([]);
    expect(result.warnings).toEqual([
      'Doq: image "./gone.png" in src/content/docs/guides/a.md does not exist.',
      'Doq: image "../../../../../secret.png" in src/content/docs/guides/a.md is outside the project, so it is not published.',
    ]);
  });
});
