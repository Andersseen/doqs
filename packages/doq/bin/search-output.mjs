// Node-only ownership and replacement rules for the search bundle directory. Never import this from browser code.
//
// A bundle directory is only ever replaced when every entry in it can be proven to be ours: either it is listed, with a
// matching checksum, in the manifest a previous run wrote, or (explicit migration only) it follows Pagefind's own layout.
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

export const MANIFEST = '.doq-search.json';
const GENERATOR = '@doqs/analog/search-index';
const STAGING_PREFIX = '.doq-search-staging-';

/** Files Pagefind itself writes. Used only by the explicit legacy migration. */
const PAGEFIND_LAYOUT = [
  /^pagefind\.js$/,
  /^pagefind-(entry\.json|worker\.js|highlight\.js)$/,
  /^pagefind-(ui|modular-ui|component-ui)\.(js|css)$/,
  /^pagefind\.[a-z0-9_-]+\.pf_meta$/i,
  /^wasm\.[a-z0-9_-]+\.pagefind$/i,
  /^(fragment|index)\/[a-z0-9_-]+\.pf_(fragment|index)$/i,
  /^filter\/[a-z0-9_-]+\.pf_filter$/i,
];
const PAGEFIND_DIRECTORIES = new Set(['fragment', 'index', 'filter']);

const toPosix = (path) => path.split(sep).join('/');
const sha256 = async (file) => createHash('sha256').update(await readFile(file)).digest('hex');
const missing = (error) => {
  if (error?.code === 'ENOENT') return undefined;
  throw error;
};

/** Refuse links (and Windows junctions) and files anywhere on the way from the site directory to the output. */
export async function assertPlainPath(siteDir, outputPath) {
  let current = siteDir;
  for (const part of relative(siteDir, outputPath).split(sep)) {
    current = join(current, part);
    const info = await lstat(current).catch(missing);
    if (!info) return;
    if (info.isSymbolicLink()) throw new Error(`doq-search: ${current} is a symbolic link or junction. Refusing to write the search index through it.`);
    if (!info.isDirectory()) throw new Error(`doq-search: ${current} exists and is not a directory. Choose another outputDir.`);
  }
}

async function listEntries(root, directory = root) {
  const files = [];
  const directories = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const name = toPosix(relative(root, path));
    if (entry.isDirectory()) {
      directories.push(name);
      const nested = await listEntries(root, path);
      files.push(...nested.files);
      directories.push(...nested.directories);
    } else files.push({ name, path, regular: entry.isFile() });
  }
  return { files, directories };
}

async function readManifest(outputPath) {
  const text = await readFile(join(outputPath, MANIFEST), 'utf8').catch(missing);
  if (text === undefined) return undefined;
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch {
    manifest = undefined;
  }
  if (manifest?.generator !== GENERATOR || manifest.version !== 1 || !manifest.files || typeof manifest.files !== 'object') {
    throw new Error(`doq-search: ${join(outputPath, MANIFEST)} is not a manifest this version wrote. Nothing was changed; remove or rename the directory yourself.`);
  }
  return manifest;
}

const refusal = (outputPath, reason, unknown, hint) =>
  new Error(
    `doq-search: refusing to replace ${outputPath}: ${reason}${unknown.length ? ` (${unknown.slice(0, 5).join(', ')}${unknown.length > 5 ? `, and ${unknown.length - 5} more` : ''})` : ''}. Nothing was changed. ${hint}`,
  );

/**
 * Throw unless `outputPath` is absent, empty, or consists only of files this generator owns.
 * With `migrateLegacy`, a bundle written before the manifest existed is accepted when every entry follows Pagefind's layout.
 */
export async function assertReplaceable(outputPath, { migrateLegacy = false } = {}) {
  if (!(await lstat(outputPath).catch(missing))) return;
  const { files, directories } = await listEntries(outputPath);
  if (!files.length && !directories.length) return;
  const manifest = await readManifest(outputPath);
  const move = 'Move those files elsewhere, or pass a different --output directory.';
  let unknown;
  if (manifest) {
    unknown = [];
    for (const file of files) {
      if (file.name === MANIFEST && file.regular) continue;
      if (!file.regular || !Object.hasOwn(manifest.files, file.name) || manifest.files[file.name] !== (await sha256(file.path))) unknown.push(file.name);
    }
    const owned = new Set(Object.keys(manifest.files).flatMap((name) => name.split('/').slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join('/'))));
    unknown.push(...directories.filter((name) => !owned.has(name)).map((name) => `${name}/`));
    if (unknown.length) throw refusal(outputPath, 'it holds files doq-search did not write, or that changed since it wrote them', unknown, move);
    return;
  }
  const names = new Set(files.map((file) => file.name));
  unknown = [
    ...files.filter((file) => !file.regular || !PAGEFIND_LAYOUT.some((pattern) => pattern.test(file.name))).map((file) => file.name),
    ...directories.filter((name) => !PAGEFIND_DIRECTORIES.has(name)).map((name) => `${name}/`),
  ];
  const looksLikePagefind = names.has('pagefind.js') && names.has('pagefind-entry.json');
  if (unknown.length || !looksLikePagefind) {
    throw refusal(outputPath, unknown.length ? 'it holds files that are not part of a Pagefind bundle' : 'it is not a bundle doq-search wrote', unknown, move);
  }
  if (!migrateLegacy) {
    throw refusal(
      outputPath,
      `it is a Pagefind bundle without ${MANIFEST} (written by @doqs/analog 0.15 or earlier, or by Pagefind itself)`,
      [],
      'If you are sure it is generated output, run once with --migrate-legacy (migrateLegacy: true), or delete the directory yourself.',
    );
  }
}

export async function writeManifest(bundlePath) {
  const { files } = await listEntries(bundlePath);
  const entries = [];
  for (const file of files.sort((a, b) => (a.name < b.name ? -1 : 1))) entries.push([file.name, await sha256(file.path)]);
  await writeFile(join(bundlePath, MANIFEST), `${JSON.stringify({ generator: GENERATOR, version: 1, files: Object.fromEntries(entries) }, null, 2)}\n`);
}

/**
 * A private staging directory next to the site directory: outside it, so it is never indexed or deployed, and normally on
 * the same filesystem, so the final renames stay cheap. Leftovers of an interrupted run are reported, never deleted: one
 * may hold the only copy of an earlier index, or belong to a run that is still going.
 */
export async function createStaging(siteDir) {
  const parent = dirname(siteDir);
  const prefix = `${STAGING_PREFIX}${basename(siteDir)}-`;
  for (const name of await readdir(parent)) {
    if (name.startsWith(prefix)) console.warn(`doq-search: ${resolve(parent, name)} is left over from an interrupted run. Delete it once no other indexing run is active.`);
  }
  return mkdtemp(join(parent, prefix));
}

/**
 * Move the new bundle into place. This is two renames, not an atomic swap: between them the output directory does not
 * exist. If the second rename fails the previous bundle is renamed back.
 */
export async function commitBundle(bundlePath, outputPath, staging) {
  await mkdir(dirname(outputPath), { recursive: true });
  const previous = join(staging, 'previous');
  const hadPrevious = !!(await lstat(outputPath).catch(missing));
  if (hadPrevious) await rename(outputPath, previous);
  try {
    await rename(bundlePath, outputPath);
  } catch (error) {
    if (hadPrevious) {
      try {
        await rename(previous, outputPath);
      } catch {
        // Keep the staging directory: it is now the only copy of the previous index.
        const failure = new Error(`doq-search: could not replace ${outputPath} nor restore it. The previous index is in ${previous}.`, { cause: error });
        failure.keepStaging = true;
        throw failure;
      }
    }
    throw error;
  }
}

export async function removeStaging(staging) {
  await rm(staging, { recursive: true, force: true });
}
