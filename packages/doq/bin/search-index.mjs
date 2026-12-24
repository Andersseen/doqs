// Node-only static search indexer for Doq. Never import this from browser code.
import { mkdir, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertPlainPath, assertReplaceable, commitBundle, createStaging, removeStaging, writeManifest } from './search-output.mjs';

/** Pagefind only exports an ESM "import" condition, so find it by walking up from `cwd` like Node would. */
async function findPagefindEntry(cwd) {
  for (let directory = resolve(cwd); ; directory = dirname(directory)) {
    const manifestPath = resolve(directory, 'node_modules/pagefind/package.json');
    const manifest = await readFile(manifestPath, 'utf8').then(JSON.parse, () => undefined);
    const entry = manifest?.exports?.['.']?.import ?? manifest?.exports?.['.']?.default ?? manifest?.main;
    if (entry) return pathToFileURL(resolve(dirname(manifestPath), entry)).href;
    if (dirname(directory) === directory) return undefined;
  }
}

async function loadPagefind(cwd) {
  const entry = await findPagefindEntry(cwd);
  try {
    return await import(entry ?? 'pagefind');
  } catch (error) {
    if (entry || (error?.code !== 'ERR_MODULE_NOT_FOUND' && error?.code !== 'MODULE_NOT_FOUND')) throw error;
    throw new Error('doq-search: the "pagefind" package is required to build the search index. Install it with "pnpm add -D pagefind".');
  }
}

async function hasDocumentationPage(siteDir) {
  for (const file of await readdir(siteDir, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    if ((await readFile(resolve(siteDir, file), 'utf8')).includes('data-pagefind-body')) return true;
  }
  return false;
}

/**
 * Builds the Pagefind index for a prerendered Doq site.
 * Run it after the static build; it indexes elements marked `data-pagefind-body` (Doq's article) and writes the
 * bundle to `<siteDir>/<outputDir>`, which is what `search.bundlePath` should point at.
 *
 * The bundle is built and validated in a staging directory first, so a failed run leaves the previous index as it was.
 * An existing directory is replaced only when everything in it was written by this function (see search-output.mjs).
 *
 * @param {{ siteDir: string, outputDir?: string, cwd?: string, migrateLegacy?: boolean }} options
 * @returns {Promise<{ pageCount: number, outputPath: string }>}
 */
export async function indexDoqSearch(options) {
  const cwd = options.cwd ?? process.cwd();
  if (!options.siteDir) throw new Error('doq-search: siteDir is required, for example "dist/analog/public".');
  const siteDir = resolve(cwd, options.siteDir);
  const outputDir = options.outputDir ?? 'pagefind';
  const outputPath = resolve(siteDir, outputDir);
  const inside = relative(siteDir, outputPath);
  if (!inside || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) throw new Error(`doq-search: outputDir "${outputDir}" must be a directory inside the site directory.`);
  const home = await stat(resolve(siteDir, 'index.html')).catch(() => undefined);
  if (!home?.isFile()) throw new Error(`doq-search: ${siteDir} has no index.html. Run the static build (prerender) first.`);

  // Everything about the destination is checked before any work, and long before anything is moved.
  const migration = { migrateLegacy: options.migrateLegacy === true };
  await assertPlainPath(siteDir, outputPath);
  await assertReplaceable(outputPath, migration);

  // Without any data-pagefind-body element Pagefind would index every page of the host site, so refuse to start.
  if (!(await hasDocumentationPage(siteDir))) {
    throw new Error('doq-search: no documentation pages were found (no element with data-pagefind-body). Is search enabled in provideDoq() and the site prerendered?');
  }
  const pagefind = await loadPagefind(cwd);
  const staging = await createStaging(await realpath(siteDir));
  let keepStaging = false;
  try {
    const bundlePath = join(staging, 'bundle');
    const pageCount = await buildBundle(pagefind, siteDir, bundlePath);
    await writeManifest(bundlePath);
    // Indexing takes a while: look at the destination again immediately before replacing it.
    await assertPlainPath(siteDir, outputPath);
    await assertReplaceable(outputPath, migration);
    await commitBundle(bundlePath, outputPath, staging);
    return { pageCount, outputPath };
  } catch (error) {
    keepStaging = error?.keepStaging === true;
    throw error;
  } finally {
    if (!keepStaging) await removeStaging(staging);
  }
}

async function buildBundle(pagefind, siteDir, bundlePath) {
  const { index, errors: createErrors } = await pagefind.createIndex({});
  if (!index) throw new Error(`doq-search: ${createErrors.join('; ')}`);
  try {
    const added = await index.addDirectory({ path: siteDir, glob: '**/*.html' });
    if (added.errors.length) throw new Error(`doq-search: ${added.errors.join('; ')}`);
    // Pagefind's own writeFiles() can answer before its files have reached the disk (seen on Windows: an empty pagefind-entry.json),
    // and closing it then would cut them short. Taking the files in memory and writing them here waits for every one.
    const written = await index.getFiles();
    if (written.errors.length) throw new Error(`doq-search: ${written.errors.join('; ')}`);
    await mkdir(bundlePath, { recursive: true });
    for (const file of written.files) {
      const target = join(bundlePath, file.path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, file.content);
    }
    // Pagefind skips pages without a data-pagefind-body element once any page has one, so count what it kept.
    let entry;
    try {
      entry = JSON.parse(await readFile(resolve(bundlePath, 'pagefind-entry.json'), 'utf8'));
      await stat(resolve(bundlePath, 'pagefind.js'));
    } catch (error) {
      throw new Error('doq-search: Pagefind produced an incomplete bundle (pagefind.js or pagefind-entry.json is missing or unreadable).', { cause: error });
    }
    const pageCount = Object.values(entry?.languages ?? {}).reduce((total, language) => total + (language.page_count ?? 0), 0);
    if (!pageCount) throw new Error('doq-search: Pagefind kept no pages. Check the build output for indexing errors.');
    // Doq ships its own UI, so Pagefind's default widgets would only be dead weight in the deployed bundle.
    for (const file of await readdir(bundlePath)) {
      if (/^pagefind-(component-ui|modular-ui|ui|highlight)\./.test(file)) await rm(resolve(bundlePath, file));
    }
    return pageCount;
  } finally {
    await index.deleteIndex();
    await pagefind.close();
  }
}
