/**
 * The published TypeScript contract, checked the way a consumer sees it: `pnpm verify:types [tarball]`.
 *
 * A project outside this workspace installs the previous release from npm, compiles typical calls, upgrades to the packed
 * tarball and compiles again, under TypeScript 5.9 and 6.0 with NodeNext and Bundler resolution. Only declarations from
 * the installed package are read; strict peer dependencies stay on. Needs the network.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { analogPin } from './analog-pin.ts';

const repo = resolve(import.meta.dirname, '..');
const { version } = JSON.parse(await readFile(join(repo, 'packages/doq/package.json'), 'utf8')) as { version: string };
const tarball = resolve(process.argv[2] ?? join(repo, `artifacts/doqs-analog-${version}.tgz`));
const previous = '0.15.0';

/** Calls that compiled before this release and must keep compiling. */
const existing = `import { defineDoqConfig, doqRoutes, type DoqConfig } from '@doqs/analog';
const full: DoqConfig = defineDoqConfig({ contentDirectory: 'docs', basePath: '/docs', unmatched: 'continue' });
doqRoutes();
doqRoutes(full);
doqRoutes({ basePath: '/docs', routeParam: '**' });
doqRoutes({ basePath: '/docs', versioning: { current: { id: '2', label: '2.x' }, archives: [] } });
const narrow: Pick<DoqConfig, 'basePath' | 'routeParam' | 'versioning'> = { basePath: '/x' };
doqRoutes(narrow);
`;
/** Literal configuration that the runtime always supported and 0.15 rejected. */
const literal = `import { doqRoutes } from '@doqs/analog';
doqRoutes({ basePath: '/docs', unmatched: 'continue' });
doqRoutes({ basePath: '/docs', i18n: { defaultLocale: 'en', locales: [{ id: 'en', label: 'English' }] } });
doqRoutes({ contentDirectory: 'docs', basePath: '/docs' });
`;
const typo = `import { doqRoutes } from '@doqs/analog';
doqRoutes({ basePth: '/docs' });
`;
const badValue = `import { doqRoutes } from '@doqs/analog';
doqRoutes({ unmatched: 'skip' });
`;

const dir = await mkdtemp(join(tmpdir(), 'doq-types-consumer-'));
const run = (command: string, args: string[]) =>
  spawnSync(command, args, { cwd: dir, encoding: 'utf8', env: { ...process.env, CI: 'true' } });
const must = (args: string[]) => {
  console.log(`types-consumer: pnpm ${args.join(' ')}`);
  const result = run('pnpm', args);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
};
try {
  const angular = '~21.2.2';
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({
      name: 'doq-types-consumer',
      private: true,
      type: 'module',
      scripts: {},
      dependencies: {
        '@angular/common': angular,
        '@angular/core': angular,
        '@angular/platform-browser': angular,
        '@angular/router': angular,
        '@angular/compiler': angular,
        '@analogjs/content': analogPin,
        rxjs: '~7.8.0',
        marked: '^15.0.7',
        prismjs: '^1.29.0',
        'front-matter': '^4.0.2',
        'marked-gfm-heading-id': '^4.1.1',
        'marked-highlight': '^2.2.1',
        'marked-mangle': '^1.1.10',
      },
      devDependencies: {
        '@types/node': '^22.0.0',
        typescript5: 'npm:typescript@~5.9.3',
        typescript6: 'npm:typescript@~6.0.0',
      },
    }),
  );
  must(['add', '--config.strict-peer-dependencies=true', `@doqs/analog@${previous}`]);
  const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  await writeFile(join(dir, 'existing.ts'), existing);
  await writeFile(join(dir, 'literal.ts'), literal);
  await writeFile(join(dir, 'typo.ts'), typo);
  await writeFile(join(dir, 'bad-value.ts'), badValue);

  const check = (file: string, ts: string, resolution: 'NodeNext' | 'Bundler') => {
    const result = run('node', [
      `node_modules/typescript${ts}/bin/tsc`,
      '--strict',
      '--noEmit',
      '--skipLibCheck',
      '--target',
      'es2022',
      '--module',
      resolution === 'NodeNext' ? 'NodeNext' : 'ESNext',
      '--moduleResolution',
      resolution,
      '--types',
      'node',
      file,
    ]);
    return { ok: result.status === 0, output: result.stdout };
  };
  const compilers = [
    ['5', 'NodeNext'],
    ['5', 'Bundler'],
    ['6', 'NodeNext'],
    ['6', 'Bundler'],
  ] as const;
  for (const [ts, resolution] of compilers) {
    const label = `${previous} TypeScript ${ts} ${resolution}`;
    const base = check('existing.ts', ts, resolution);
    assert.ok(base.ok, `${label}: existing calls\n${base.output}`);
    assert.match(
      check('literal.ts', ts, resolution).output,
      /unmatched|i18n/,
      `${label}: negative control, the old declaration rejects the literals`,
    );
    console.log(`types-consumer: PASS ${label} (existing calls compile; literals rejected, as audited)`);
  }

  manifest.dependencies['@doqs/analog'] = `file:${tarball}`;
  await writeFile(join(dir, 'package.json'), JSON.stringify(manifest));
  must(['install', '--config.strict-peer-dependencies=true', '--no-frozen-lockfile']);
  const installed = JSON.parse(await readFile(join(dir, 'node_modules/@doqs/analog/package.json'), 'utf8'));
  assert.equal(installed.version, version);
  for (const [ts, resolution] of compilers) {
    const label = `${version} TypeScript ${ts} ${resolution}`;
    for (const file of ['existing.ts', 'literal.ts']) {
      const result = check(file, ts, resolution);
      assert.ok(result.ok, `${label}: ${file}\n${result.output}`);
    }
    assert.match(check('typo.ts', ts, resolution).output, /basePth/, `${label}: a misspelled key must fail`);
    assert.match(check('bad-value.ts', ts, resolution).output, /skip/, `${label}: an unknown value must fail`);
    console.log(`types-consumer: PASS ${label} (upgrade from ${previous}; literals compile; typo and bad value fail)`);
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
