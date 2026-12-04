/**
 * What the official website must actually serve: `pnpm verify:site`.
 *
 *   node scripts/site-check.ts [--env=production|preview] [--url=https://…] [--dist=<public dir>] [--retries=<n>]
 *
 * Without --url the built output is served by Cloudflare Pages' own local runtime (`wrangler pages dev`), so status codes,
 * the 404 fallback, trailing-slash redirects and content types are Pages' rules, not a generic static server's. With --url
 * the same checks run over HTTP against a deployment; --dist is then optional and only adds the artifact inventory check.
 * --env defaults to DOQ_SITE_ENV, then production; the expected origin is DOQ_SITE_ORIGIN, then the official one.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveSiteEnvironment } from '../apps/site/src/lib/site-config.ts';
import { checkSite } from './site-check/lib.ts';

const repo = resolve(import.meta.dirname, '..');
const flag = (name: string) =>
  process.argv
    .slice(2)
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.slice(name.length + 3);

const { preview, origin } = resolveSiteEnvironment({
  ...process.env,
  DOQ_SITE_ENV: flag('env') ?? process.env['DOQ_SITE_ENV'],
});
const url = flag('url')?.replace(/\/+$/, '');
const dist = flag('dist') ?? (url ? undefined : resolve(repo, 'apps/site/dist/analog/public'));
const retries = Number(flag('retries') ?? 0);

async function artifactRoutes(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split('\\').join('/'))
    .filter((file) => file !== '404.html')
    .map((file) => `/${file.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '')}`.replace(/(.)\/$/, '$1'))
    .sort();
}

async function startPages(directory: string): Promise<{ base: string; stop: () => void }> {
  if (!existsSync(join(directory, 'index.html')))
    throw new Error(`site-check: ${directory} has no build; run "pnpm build".`);
  const port = Number(process.env['PORT'] ?? 8791);
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(
    'pnpm',
    ['--filter', 'site', 'exec', 'wrangler', 'pages', 'dev', directory, '--ip', '127.0.0.1', '--port', String(port)],
    {
      cwd: repo,
      detached: process.platform !== 'win32',
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false' },
    },
  );
  let output = '';
  child.stdout.on('data', (data) => (output += data));
  child.stderr.on('data', (data) => (output += data));
  const stop = () => {
    if (child.exitCode !== null) return;
    if (process.platform !== 'win32') process.kill(-child.pid!, 'SIGTERM');
    else child.kill();
  };
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error(`site-check: wrangler pages dev exited.\n${output}`);
    // Ready only once our own process says so: another server on the port must not be mistaken for it.
    if (
      output.includes('Ready on') &&
      (await fetch(base).then(
        () => true,
        () => false,
      ))
    )
      return { base, stop };
    await new Promise((done) => setTimeout(done, 500));
  }
  stop();
  throw new Error(`site-check: wrangler pages dev did not become ready.\n${output}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const server = url ? undefined : await startPages(dist!);
  const base = url ?? server!.base;
  try {
    const routes = dist ? await artifactRoutes(dist) : undefined;
    const headingFile = dist ? await readFile(join(dist, '404.html'), 'utf8').catch(() => undefined) : undefined;
    if (dist && !headingFile)
      throw new Error(
        'site-check: the artifact has no 404.html; Pages would answer every unknown URL with the homepage.',
      );
    let problems: string[] = [];
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt) await new Promise((done) => setTimeout(done, 10_000));
      const result = await checkSite({ base, preview, origin, routes });
      problems = result.problems;
      if (!problems.length) {
        console.log(
          `site-check: PASS ${url ?? 'local artifact on wrangler pages dev'} (${preview ? 'preview' : 'production'}, ${result.pages} pages)`,
        );
        break;
      }
    }
    if (problems.length) {
      console.error(`site-check: FAIL ${base}\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
      process.exitCode = 1;
    }
  } finally {
    server?.stop();
  }
}
