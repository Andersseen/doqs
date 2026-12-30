export interface DoqDocumentAttributes {
  title?: string;
  description?: string;
  group?: string;
  order?: number;
  slug?: string;
  demo?: string;
}

export interface DoqDocument {
  sourceFilename: string;
  sourceSlug: string;
  routePath: string;
  slug: string;
  title: string;
  description: string;
  group: string;
  order: number;
  headings: readonly { id: string; text: string; level: number }[];
  attributes: DoqDocumentAttributes;
}

const UTC_MIDNIGHT = /^(\d{4}-\d{2}-\d{2})T00:00:00\.000Z$/;

/**
 * Text of a frontmatter value. YAML reads `title: 2026` as a number, `title: 2026-03-01` as a date and `title: yes` as a
 * boolean, so the declared `string` type is only what the author meant. Dates keep the day as it was written; Analog's file
 * list is JSON, where the same date is already an ISO string. Objects, lists and empty values have no text and return ''.
 */
function doqText(value: unknown): string {
  if (typeof value === 'string') return value.trim().replace(UTC_MIDNIGHT, '$1');
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return doqText(value.toISOString());
  return '';
}

/** A `slug` as text; YAML reads `slug: 2026` as a number. Anything that is neither text nor a number is a mistake. */
function doqSlug(value: unknown, file: string): string {
  if (value !== null && typeof value !== 'string' && typeof value !== 'number') throw new Error(`Doq: "slug" must be text in ${file}. Write it in quotes, for example slug: "2026-03-01".`);
  const slug = String(value ?? '').trim();
  if (!slug) throw new Error(`Doq: invalid empty slug in ${file}. Give "slug" a value, or remove the line to use the file name.`);
  return slug.replace(/^\/+|\/+$/g, '');
}

/** `order` as a number, also when it is written in quotes; 100 when there is none. */
function doqOrder(value: unknown): number {
  const order = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof order === 'number' && Number.isFinite(order) ? order : 100;
}

/** Frontmatter keys Doqs shows as text. */
const TEXT_KEYS = ['title', 'description', 'group'] as const;

/** The first text key that holds an object or a list, which cannot be shown and is always an authoring mistake. */
function invalidDoqTextKey(attributes: unknown): string | undefined {
  const values = (attributes ?? {}) as Record<string, unknown>;
  return TEXT_KEYS.find(key => typeof values[key] === 'object' && values[key] !== null && !(values[key] instanceof Date));
}

/** Public URL of `slug` below `basePath` ("/docs" + "a/b" → "/docs/a/b"; "/" + "a/b" → "/a/b"). */
export function joinDoqPath(basePath: string, slug: string): string {
  return `/${[...basePath.split('/').filter(Boolean), slug].filter(Boolean).join('/')}`;
}

/** Normalize Analog's content-file metadata into the single URL/navigation model Doq uses. */
export function normalizeDoqDocument(
  file: { filename: string; attributes: DoqDocumentAttributes; toc?: DoqDocument['headings'] },
  contentDirectory: string,
  basePath: string,
): DoqDocument | null {
  const root = `src/content/${contentDirectory.replace(/^\/+|\/+$/g, '')}/`;
  const filename = file.filename.replace(/\\/g, '/');
  const rootIndex = filename.lastIndexOf(root);
  if (rootIndex < 0 || (rootIndex > 0 && filename[rootIndex - 1] !== '/') || !filename.endsWith('.md')) return null;
  // One spelling for accents: macOS and some editors store them decomposed, and a URL must not depend on that.
  const sourceSlug = filename.slice(rootIndex + root.length, -3).replace(/\/index$/, '').normalize('NFC');
  if (!sourceSlug || sourceSlug.split('/').some(part => !part || part === '.' || part === '..')) return null;
  const explicitSlug: unknown = file.attributes.slug;
  const slug = (explicitSlug !== undefined && doqSlug(explicitSlug, filename).normalize('NFC')) || sourceSlug;
  if (slug.split('/').some(part => !/^[\p{L}\p{N}_~-]+$/u.test(part))) {
    throw new Error(`Doq: invalid slug "${slug}" in ${filename}; use non-empty path segments containing letters, numbers, "_", "-", or "~".`);
  }
  const sourceParts = sourceSlug.split('/');
  // Values that are not text count as missing here: one bad file must not empty every page. The build rejects them by name.
  const title = doqText(file.attributes.title) || sourceParts[sourceParts.length - 1] || 'Untitled';
  const description = doqText(file.attributes.description);
  const group = doqText(file.attributes.group);
  const routePath = joinDoqPath(basePath, slug);
  return {
    sourceFilename: filename,
    sourceSlug,
    routePath,
    slug,
    title,
    description,
    group: group || sourceSlug.split('/').slice(0, -1).join(' / ') || 'Guide',
    order: doqOrder(file.attributes.order),
    headings: file.toc ?? [],
    attributes: { ...file.attributes, title, description: description || undefined, group: group || undefined },
  };
}

export function sortDoqDocuments(documents: readonly DoqDocument[]): DoqDocument[] {
  const sorted = [...documents].sort((a, b) => a.order - b.order || a.routePath.localeCompare(b.routePath));
  const routes = new Map<string, DoqDocument>();
  for (const document of sorted) {
    const previous = routes.get(document.routePath);
    if (previous) {
      throw new Error(`Doq: duplicate public route "${document.routePath}" from ${previous.sourceFilename} and ${document.sourceFilename}.`);
    }
    routes.set(document.routePath, document);
  }
  return sorted;
}

/** Path of a prerender entry for error messages; Analog adds `path` and `extension` to the fields Doq needs. */
function prerenderSource(file: { name: string; relativePath?: string; path?: string; extension?: string }): string {
  return [file.path, file.relativePath, `${file.name}${file.extension ? `.${file.extension}` : ''}`].filter(Boolean).join('/');
}

interface NodeFs { readdirSync(path: string): string[]; readFileSync(path: string, encoding: 'utf8'): string }

const NAMELESS = 'a file in ';

/**
 * Analog hands over an empty `name` for a file name with more than one dot (`v1.2.md`), so the file is looked up on disk
 * by its content. Only runs while a build is failing; without file access the document title identifies the page instead.
 */
function namelessSource(file: { relativePath?: string; path?: string; content?: string; attributes?: { slug?: unknown; title?: unknown } }): string {
  const directory = [file.path, file.relativePath].filter(Boolean).join('/');
  try {
    const node = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }).process;
    const fs = node?.getBuiltinModule?.('node:fs') as NodeFs | undefined;
    const found = fs?.readdirSync(directory).find(name => /\..*\.|^\./.test(name) && fs.readFileSync(`${directory}/${name}`, 'utf8') === file.content);
    if (found) return `${directory}/${found}`;
  } catch { /* The directory is not relative to the working directory, or it cannot be read. */ }
  const title = doqText(file.attributes?.title);
  return `${NAMELESS}${directory || 'the content directory'}${title ? ` titled "${title}"` : ''}`;
}

/**
 * Build the static URL for one file supplied by Analog's recursive content prerender route. A file that is not Markdown, such
 * as an image next to its page, has none: the result is empty and Analog skips it.
 */
export function doqPrerenderRoute(
  file: { name: string; relativePath?: string; attributes?: { slug?: unknown } },
  basePath = '/docs',
  reservedSegment?: string,
): string {
  const { extension } = file as { extension?: string };
  if (extension && extension !== 'md') return '';
  const customSlug = file.attributes?.slug;
  const invalidKey = invalidDoqTextKey(file.attributes);
  if (invalidKey) {
    throw new Error(`Doq: "${invalidKey}" must be text in ${prerenderSource(file)}; it is an object or a list. Quote the value if it is meant literally.`);
  }
  let slug: string;
  if (customSlug !== undefined) {
    slug = doqSlug(customSlug, prerenderSource(file));
  } else {
    if (!file.name) {
      const source = namelessSource(file);
      const page = source.endsWith('.md') || !!doqText((file.attributes as { title?: unknown } | undefined)?.title);
      // Other files in a content folder (`.DS_Store`, `diagram.v2.png`) are not pages.
      if (!page && (file.relativePath || !source.startsWith(NAMELESS))) return '';
      throw new Error(`Doq: the name of ${source} cannot become a URL. Remove the extra dots ("v1.2.md" → "v1-2.md") or set "slug:" in its frontmatter.`);
    }
    slug = [file.relativePath, file.name].filter(Boolean).join('/').replace(/\/index$/, '');
  }
  slug = slug.normalize('NFC');
  if (!slug || slug.split('/').some(part => !/^[\p{L}\p{N}_~-]+$/u.test(part))) {
    throw new Error(`Doq: invalid prerender slug "${slug}" for "${prerenderSource(file)}"; use letters, numbers, "_", "-" or "~" in the file name or in "slug:".`);
  }
  if (reservedSegment && slug.split('/')[0] === reservedSegment) {
    throw new Error(`Doq: slug "${slug}" for "${file.name}" collides with the reserved archive prefix "${reservedSegment}/".`);
  }
  return joinDoqPath(basePath, slug);
}
