/**
 * Proves the onboarding path on an independent project: a bare Analog application (no Doqs wiring) installs the packed
 * tarball, `doq doctor` reports the real gaps, `doq init` scaffolds, the printed snippets are applied the way a developer would,
 * `doq doctor` then passes, and a production build prerenders and indexes the documentation.
 *
 *   node scripts/init-consumer.ts [tarball] [outDir] [--mode=embedded|docs-first] [--angular=21|22] [--analog=3|<version>]
 *
 * outDir defaults to $DOQ_INIT_CONSUMER_DIR or <tmp>/doq-init-consumer-<mode>[-ng22]. No workspace links, no repository sources.
 * --analog=3 builds the host the way `npm create analog@latest` does: Analog 3 with separate angular() and nitro() plugins.
 * --analog=<version> pins the Analog packages exactly (diagnostics only; strict peers are relaxed because the pin may
 * be older than the range Doqs supports).
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { analog3Dependencies, analog3Pin, analogPin, angular22Range } from './analog-pin.ts';
import { buildAot } from './aot-guard.ts';

const repo = resolve(import.meta.dirname, '..');
const flags = process.argv.slice(2).filter((arg) => arg.startsWith('--'));
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const flag = (name: string) => flags.find((entry) => entry.startsWith(`--${name}=`))?.slice(name.length + 3);
const mode = flag('mode') ?? 'embedded';
const angular = flag('angular') ?? '21';
if (mode !== 'embedded' && mode !== 'docs-first') throw new Error(`Unknown --mode=${mode}`);
if (angular !== '21' && angular !== '22') throw new Error(`Unknown --angular=${angular}`);
const analog3 = flag('analog') === '3';
const analog = analog3 ? undefined : flag('analog');
if (analog !== undefined && !/^\d+\.\d+\.\d+$/.test(analog)) throw new Error(`Unknown --analog=${analog}`);
const analogRange = analog ?? (analog3 ? analog3Pin : analogPin);
const { version } = JSON.parse(await readFile(resolve(repo, 'packages/doq/package.json'), 'utf8')) as {
  version: string;
};
const tarball = resolve(positional[0] ?? `artifacts/doqs-analog-${version}.tgz`);
const outDir = resolve(
  positional[1] ??
    process.env['DOQ_INIT_CONSUMER_DIR'] ??
    resolve(
      tmpdir(),
      `doq-init-consumer-${mode}${angular === '22' ? '-ng22' : ''}${flag('analog') ? `-analog${flag('analog')}` : ''}`,
    ),
);
if (outDir === repo || outDir.startsWith(`${repo}/`))
  throw new Error(`The consumer must live outside the repository: ${outDir}`);
await readFile(tarball).catch(() => {
  throw new Error(`Tarball not found: ${tarball}. Run "pnpm pack:doq" first.`);
});

const write = async (path: string, text: string) => {
  await mkdir(resolve(outDir, path, '..'), { recursive: true });
  await writeFile(resolve(outDir, path), text);
};
const read = (path: string) => readFile(resolve(outDir, path), 'utf8');
const run = (command: string, args: string[], expected: number | null = 0) => {
  console.log(`init-consumer: ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { cwd: outDir, encoding: 'utf8', env: { ...process.env, CI: 'true' } });
  if (expected !== null && result.status !== expected) {
    console.error(result.stdout, result.stderr);
    throw new Error(`"${command} ${args.join(' ')}" exited ${result.status}, expected ${expected}`);
  }
  return result;
};
const json = (args: string[], expected: number | null = 0) => {
  const result = run('pnpm', ['--silent', 'exec', 'doq', ...args, '--json'], expected);
  return JSON.parse(result.stdout) as any;
};

/** The complete files a reader copies from the Analog configuration guide, for one Analog version tab. */
async function guideFiles(tab: string): Promise<Record<string, string>> {
  const guide = await readFile(resolve(repo, 'apps/site/src/content/docs/analog-configuration.md'), 'utf8');
  const fence = (from: string) => {
    const start = guide.indexOf('```ts\n', guide.indexOf(from)) + 6;
    assert.ok(guide.includes(from), `the guide has no "${from.trim()}"`);
    return guide.slice(start, guide.indexOf('\n```', start));
  };
  return {
    'src/doq.paths.ts': fence(':::code src/doq.paths.ts\n'),
    'vite.config.ts': fence(`:::tab ${tab}\n`),
    'src/app/app.config.ts': fence(':::code src/app/app.config.ts\n'),
  };
}

// 1. A bare Analog host: router and platform only. Content, prismjs and Doqs are what the documentation says to add.
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const showcase = resolve(repo, 'apps/showcase-b');
for (const file of [
  'tsconfig.json',
  'tsconfig.app.json',
  'angular.json',
  'index.html',
  'src/main.ts',
  'src/main.server.ts',
  'src/vite-env.d.ts',
  'src/app/app.config.server.ts',
  '.gitignore',
])
  await cp(resolve(showcase, file), resolve(outDir, file));
await cp(resolve(showcase, 'public'), resolve(outDir, 'public'), { recursive: true });
await write(
  'src/app/app.ts',
  `import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`<header><a href="/">Acme</a> · <a href="${mode === 'embedded' ? '/docs' : '/introduction'}">Docs</a></header><router-outlet />\`,
})
export class App {}
`,
);
await write(
  'src/app/app.config.ts',
  `import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideFileRouter, requestContextInterceptor } from '@analogjs/router';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideFileRouter(),
    provideHttpClient(withInterceptors([requestContextInterceptor])),
    provideClientHydration(withEventReplay()),
  ],
};
`,
);
const page = (name: string, text: string) => `import { Component } from '@angular/core';

@Component({ selector: 'app-${name}', template: \`<main><h1>${text}</h1></main>\` })
export default class Page {}
`;
await write(
  mode === 'embedded' ? 'src/app/pages/index.page.ts' : 'src/app/pages/about.page.ts',
  page('page', mode === 'embedded' ? 'Acme home' : 'About Acme'),
);
await write('src/styles.css', 'body { font-family: system-ui, sans-serif; }\n');
// Analog 3 no longer adds the Angular and Nitro plugins itself.
const separateImports = analog3
  ? "import angular from '@analogjs/vite-plugin-angular';\nimport nitro from '@analogjs/vite-plugin-nitro';\n"
  : '';
const separatePlugins = analog3 ? ', angular(), nitro()' : '';
const hostRoutes = mode === 'embedded' ? "['/']" : "['/about']";
await write(
  'vite.config.ts',
  `import { defineConfig } from 'vite';
import analog from '@analogjs/platform';
${separateImports}
export default defineConfig({
  build: { target: ['es2022'] },
  resolve: { mainFields: ['module'] },
  plugins: [analog({ ssr: true, static: true, prerender: { routes: async () => ${hostRoutes} } })${separatePlugins}],
});
`,
);
const ng = (range: string) => (angular === '22' ? angular22Range : range);
await write(
  'package.json',
  `${JSON.stringify(
    {
      name: `doq-init-consumer-${mode}${angular === '22' ? '-ng22' : ''}`,
      version: '0.0.0',
      private: true,
      type: 'module',
      scripts: { build: 'vite build' },
      dependencies: {
        '@analogjs/router': analogRange,
        '@angular/common': ng('^21.2.2'),
        '@angular/compiler': ng('^21.2.2'),
        '@angular/core': ng('^21.2.2'),
        '@angular/forms': ng('^21.2.2'),
        '@angular/platform-browser': ng('^21.2.2'),
        '@angular/platform-server': ng('^21.2.2'),
        '@angular/router': ng('^21.2.2'),
        h3: '^1.13.0',
        rxjs: '~7.8.0',
        tslib: '^2.3.0',
        ...(analog3 ? analog3Dependencies.dependencies : {}),
      },
      devDependencies: {
        '@analogjs/platform': analogRange,
        '@analogjs/vite-plugin-angular': analogRange,
        '@angular/build': ng('^21.2.2'),
        '@angular/cli': ng('^21.2.2'),
        '@angular/compiler-cli': ng('^21.2.2'),
        typescript: angular === '22' ? '~6.0.0' : '~5.9.3',
        vite: '^8.0.0',
        ...(analog3 ? analog3Dependencies.devDependencies : {}),
      },
    },
    null,
    2,
  )}\n`,
);
const peerFlag = analog ? [] : ['--config.strict-peer-dependencies=true'];
run('pnpm', ['install', ...peerFlag]);

// 2. Install Doqs exactly as the documentation says, from the packed tarball.
run('pnpm', ['add', `@doqs/analog@file:${tarball}`, `@analogjs/content@${analogRange}`, 'prismjs', ...peerFlag]);
assert.match(
  (await run('pnpm', ['--silent', 'exec', 'doq', '--version'])).stdout.trim(),
  new RegExp(`^${version.replace(/\./g, '\\.')}$`),
);

// 3. Doctor before integration: real, actionable gaps and a failing exit code.
const before = json(['doctor'], 1);
const failing = new Set(before.findings.filter((item: any) => item.status === 'FAIL').map((item: any) => item.id));
for (const id of ['config.paths', 'setup.providers', 'setup.stylesheet', 'setup.prerender'])
  assert.ok(failing.has(id), `doctor must report ${id} before integration; got ${[...failing].join(', ')}`);
assert.ok(
  before.findings.filter((item: any) => item.status === 'FAIL').every((item: any) => item.fix),
  'every failure carries a fix',
);
assert.equal(before.findings.find((item: any) => item.id === 'peer.@angular/core')?.status, 'PASS');
assert.equal(before.findings.find((item: any) => item.id === 'search.enabled')?.status, 'PASS');
assert.equal(
  before.findings.some((item: any) => item.id === 'search.pagefind'),
  false,
  'no Pagefind demand while search is off',
);

// 4. Init: dry run writes nothing, the real run scaffolds, a second run changes nothing.
const modeArgs = mode === 'docs-first' ? ['--mode', 'docs-first'] : [];
const dry = json(['init', '--dry-run', ...modeArgs], 0);
assert.ok(dry.files.every((file: any) => file.status === 'create'));
await assert.rejects(read('src/doq.paths.ts'), /ENOENT/);
const init = json(['init', ...modeArgs], 0);
assert.equal(init.scaffold, 'complete');
assert.equal(init.integration, 'incomplete');
assert.equal(init.basePath, mode === 'embedded' ? '/docs' : '/');
const again = json(['init', ...modeArgs], 0);
assert.deepEqual(
  again.files.map((file: any) => file.status),
  ['unchanged', 'unchanged', 'unchanged'],
);

// 5. Apply what init printed. Each snippet is used as printed (imports and option lines are taken from it).
const step = (id: string) => init.steps.find((entry: any) => entry.id === id);
const lines = (id: string) => step(id).snippet.code.split('\n') as string[];
const imports = (id: string) => lines(id).filter((line) => line.startsWith('import '));
const stylesheetLine = step('stylesheet').snippet.code;
await write('src/styles.css', `${stylesheetLine}\n${await read('src/styles.css')}`);

const prerenderLine = lines('prerender').find((line) => line.startsWith('prerender:'))!;
const highlighterLine = lines('prerender').find((line) => line.startsWith('content:'))!;
// Docs-first: the snippet has no '/' entry (the helper includes the root); the host keeps its own /about route.
const hostPrerender =
  mode === 'docs-first'
    ? prerenderLine.replace('doqPrerenderRoutes(doqPaths)]', "doqPrerenderRoutes(doqPaths), '/about']")
    : prerenderLine;
// Printed only for an Analog version with the concurrent-build race (before 2.9.4).
const sequentialImports = step('sequential-builds') ? imports('sequential-builds') : [];
const vite = `import { defineConfig } from 'vite';
import analog from '@analogjs/platform';
${separateImports}${[...imports('prerender'), ...imports('deterministic-markdown'), ...sequentialImports].join('\n')}

export default defineConfig({
  build: { target: ['es2022'] },
  resolve: { mainFields: ['module'] },
  plugins: [
    analog({
      ssr: true,
      static: true,
      ${highlighterLine}
      ${hostPrerender}
    })${separatePlugins},
    doqDeterministicMarkdown(),
    doqContentImages(),${sequentialImports.length ? '\n    doqSequentialBuilds(),' : ''}
  ],
});
`;
await write('vite.config.ts', vite);

let appConfig = await read('src/app/app.config.ts');
appConfig = `${imports('providers')
  .filter((line) => !line.includes('provideFileRouter, withExtraRoutes'))
  .join('\n')}\nimport { withExtraRoutes } from '@analogjs/router';\n${appConfig}`;
appConfig = appConfig
  .replace(
    'provideFileRouter(),',
    'provideFileRouter(withExtraRoutes(doqRoutes(doqConfig))),\n    provideContent(withMarkdownRenderer()),\n    provideDoq(doqConfig),',
  )
  .replace('export const appConfig', `const doqConfig = defineDoqConfig({ ...doqPaths });\n\nexport const appConfig`);
await write('src/app/app.config.ts', appConfig);
console.log(`init-consumer: applied snippets\n${vite}\n${appConfig}`);

// 6. Doctor passes everything it can establish; init reports the integration complete.
// A pinned (older) Analog is a diagnostic: doctor correctly fails its peer check, and nothing else may fail.
const after = json(['doctor'], analog ? null : 0);
const afterFailures = after.findings.filter(
  (item: any) => item.status === 'FAIL' && !(analog && String(item.id).startsWith('peer.')),
);
assert.equal(afterFailures.length, 0, JSON.stringify(afterFailures, null, 2));
assert.equal(after.findings.find((item: any) => item.id === 'setup.deterministic')?.status, 'PASS');
assert.equal(after.findings.find((item: any) => item.id === 'setup.sequential-builds')?.status, 'PASS');
assert.equal(json(['init', ...modeArgs]).integration, 'complete');

// 7. Pages an author writes without thinking about YAML or Doqs internals: a numeric title, no title, and a demo
// registered under the name of Doqs' deprecated built-in one.
await write('src/content/docs/year.md', '---\ntitle: 2026\n---\n\nA numeric title.\n');
await write('src/content/docs/untitled-page.md', 'A page without frontmatter.\n');
const ownButton = '---\ntitle: Own button\n---\n\n::demo[button]\n';
await write('src/content/docs/own-button.md', ownButton);
// Accents in the file name and in the slug, one of them decomposed as macOS can store it.
await write('src/content/docs/guías/instalación.md', '---\ntitle: Instalación\n---\n\n[Guía](./año.md)\n');
await write(`src/content/docs/guías/${'año'.normalize('NFD')}.md`, '---\ntitle: Año\n---\n\nHola.\n');
await write('src/content/docs/quick.md', '---\ntitle: Guía rápida\nslug: guía-rápida\ngroup: guías\n---\n\nHola.\n');
// An image next to its page, links without an extension, an order in quotes and a number as slug.
await cp(resolve(repo, 'apps/site/public/favicon.svg'), resolve(outDir, 'src/content/docs/guías/mark.svg'));
await write(
  'src/content/docs/guías/picture.md',
  '---\ntitle: Picture\norder: "1"\n---\n\n![Mark](./mark.svg)\n\n[Install](./instalación) and [numbers](../2027)\n',
);
await write('src/content/docs/numeric-slug.md', '---\ntitle: Numeric slug\nslug: 2027\n---\n\nHola.\n');
await write(
  'src/app/own-button-demo.ts',
  `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-own-button-demo', template: \`<button type="button" (click)="n.set(n() + 1)">Acme button {{ n() }}</button>\` })
export class OwnButtonDemo {
  readonly n = signal(0);
}
`,
);
await write(
  'src/app/app.config.ts',
  `import { OwnButtonDemo } from './own-button-demo';\n${(await read('src/app/app.config.ts')).replace('{ ...doqPaths }', '{ ...doqPaths, demos: { button: OwnButtonDemo } }')}`,
);

// 8. A frontmatter value that cannot be shown stops the build and names the file, instead of emptying the site in silence.
await write('src/content/docs/broken.md', '---\ntitle: [a, b]\n---\n\nBroken.\n');
const rejected = run('pnpm', ['build'], null);
assert.notEqual(rejected.status, 0, 'a list as title must fail the build');
assert.match(rejected.stdout + rejected.stderr, /Doq: "title" must be text in src\/content\/docs\/broken\.md/);
await rm(resolve(outDir, 'src/content/docs/broken.md'));
await rm(resolve(outDir, 'dist'), { recursive: true, force: true });

await write('src/content/docs/broken.md', '---\norder: 1\ntitle: @acme/ui: first steps\n---\n\nBroken.\n');
const unreadable = run('pnpm', ['build'], null);
assert.notEqual(unreadable.status, 0, 'invalid YAML must fail the build');
assert.match(unreadable.stdout + unreadable.stderr, /src\/content\/docs\/broken\.md:3: .* needs quotes/);
assert.equal(json(['doctor'], 1).findings.find((item: any) => item.id === 'content.yaml')?.status, 'FAIL');
await rm(resolve(outDir, 'src/content/docs/broken.md'));
await rm(resolve(outDir, 'dist'), { recursive: true, force: true });

// 9. What someone copies from the documentation builds as written, and so does what `init` printed with
// its imports in any position: with Analog 3 the build used to stop when Doqs came before Angular's plugin.
if (mode === 'embedded') {
  const variants: { name: string; files: Record<string, string> }[] = [
    { name: 'the Analog configuration guide', files: await guideFiles(analog3 ? 'Analog 3' : 'Analog 2.9') },
  ];
  if (analog3) {
    const importLines = vite.split('\n').filter((line) => line.startsWith('import '));
    const doqsLines = importLines.filter((line) => /@doqs\/analog|doq\.paths/.test(line));
    const hostLines = importLines.filter((line) => !doqsLines.includes(line));
    const rest = vite.slice(vite.indexOf('\nexport default'));
    for (const position of [0, 2, hostLines.length])
      variants.push({
        name: `Doqs imports at position ${position}`,
        files: { 'vite.config.ts': `${hostLines.toSpliced(position, 0, ...doqsLines).join('\n')}\n${rest}` },
      });
  }
  const files = [...new Set(variants.flatMap((variant) => Object.keys(variant.files)))];
  const originals = await Promise.all(files.map(async (file) => [file, await read(file)] as const));
  const restore = () => Promise.all(originals.map(([file, text]) => write(file, text)));
  await rm(resolve(outDir, 'src/content/docs/own-button.md'));
  for (const variant of variants) {
    console.log(`init-consumer: build with ${variant.name}`);
    for (const [file, text] of Object.entries(variant.files)) await write(file, `${text}\n`);
    buildAot('init-consumer', outDir, () => run('pnpm', ['build']));
    const report = json(['doctor', '--build'], analog ? null : 0);
    for (const id of ['setup.vite-import', 'build.routes', 'build.documents'])
      assert.equal(report.findings.find((item: any) => item.id === id)?.status, 'PASS', `${variant.name}: ${id}`);
    await restore();
    await rm(resolve(outDir, 'dist'), { recursive: true, force: true });
  }
  await write('src/content/docs/own-button.md', ownButton);
}

// 10. A production build, then the output checks.
buildAot('init-consumer', outDir, () => run('pnpm', ['build']));
const built = json(['doctor', '--build'], analog ? null : 0);
assert.equal(built.findings.find((item: any) => item.id === 'build.routes')?.status, 'PASS');
assert.equal(built.findings.find((item: any) => item.id === 'build.documents')?.status, 'PASS');
console.log(`init-consumer ready (${mode}, Angular ${angular}): ${resolve(outDir, 'dist/analog/public')}`);
