import { inject, PendingTasks } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { ContentRenderer, injectContentFilesMap, parseRawContentFile } from '@analogjs/content';
import { DoqDocument, DoqDocumentAttributes, normalizeDoqPathsFull } from '@doqs/analog/config';
import { DOQ_CONFIG } from '@doqs/analog/config';
import { injectDoqDocuments, resolveDoqRouteCatalog } from './doq-catalog';
import { injectDoqLinkRewriter } from './doq-content-links';

interface DocAttributes extends DoqDocumentAttributes {}

export interface DoqResolvedDocument {
  readonly filename: string;
  readonly slug: string;
  readonly attributes: DocAttributes;
  readonly content: string;
  readonly toc: readonly { id: string; text: string; level: number }[];
  /** Catalog mount path, which differs from the active locale when configured fallback selects the default locale. */
  readonly basePath: string;
}

/** Resolve content before DoqDocsComponent creates its first view, on SSR and on initial client navigation. */
export const resolveDoqDocument: ResolveFn<DoqResolvedDocument | null> = async (route, state) => {
  const config = inject(DOQ_CONFIG);
  const slug = (route.paramMap.get(config.routeParam ?? 'slug') ?? '').normalize('NFC');
  if (!slug || route.data['doqUnknownVersion']) return null;

  const catalog = resolveDoqRouteCatalog(config, route.data, state.url);
  const catalogs = normalizeDoqPathsFull(config);
  let sourceCatalog = catalog;
  let sourceDocuments = injectDoqDocuments(config, catalog.version.id, catalog.locale.id || undefined);
  let source = sourceDocuments.find(document => document.slug === slug);

  if (!source && catalogs.i18n?.fallback === 'default-locale' && !catalog.locale.default) {
    const defaultLocale = catalogs.i18n.locales.find(locale => locale.id === catalogs.i18n!.defaultLocale);
    if (defaultLocale) {
      sourceCatalog = resolveDoqRouteCatalog(config, { ...route.data, doqLocale: defaultLocale.id }, state.url);
      sourceDocuments = injectDoqDocuments(config, sourceCatalog.version.id, defaultLocale.id);
      source = sourceDocuments.find(document => document.slug === slug);
    }
  }

  if (!source) return null;

  const contentMap = injectContentFilesMap();
  const renderer = inject(ContentRenderer);
  const rewriteLinks = injectDoqLinkRewriter(config);
  const pendingTasks = inject(PendingTasks);
  const candidates = contentMapKeys(source, sourceCatalog.contentDirectory);
  const key = Object.keys(contentMap).find(candidate => candidates.has(canonicalFilename(candidate, sourceCatalog.contentDirectory)));
  const load = key ? contentMap[key] : undefined;
  if (!load) return null;

  const clearPendingTask = pendingTasks.add();
  try {
    const parsed = readContentModule(await load());
    const rendered = await renderer.render(parsed.content);
    return {
      filename: `${sourceCatalog.contentDirectory}/${slug}.md`,
      slug,
      // The catalog's values: a page without a title shows its file name, and numbers and dates are already text.
      attributes: { ...parsed.attributes, title: source.title, description: source.attributes.description, group: source.attributes.group },
      content: rewriteLinks(parsed.content, source, sourceCatalog),
      toc: rendered.toc,
      basePath: sourceCatalog.basePath,
    };
  } catch (error) {
    console.error(`Doq: failed to resolve src/content/${sourceCatalog.contentDirectory}/${slug}.md`, error);
    return null;
  } finally {
    clearPendingTask();
  }
};

/**
 * A loaded Markdown file: Analog 2 yields the frontmatter and the rendered HTML as one string, Analog 3 the module itself,
 * with the HTML as `default` and the parsed frontmatter as `metadata`.
 */
function readContentModule(loaded: unknown): { content: string; attributes: DocAttributes } {
  if (typeof loaded === 'string') return parseRawContentFile<DocAttributes>(loaded);
  const module = loaded as { default?: unknown; metadata?: DocAttributes } | null | undefined;
  if (typeof module?.default !== 'string') throw new Error('Doq: unsupported content module; expected the output of @analogjs/content 2.9 or 3.');
  return { content: module.default, attributes: module.metadata ?? {} };
}

/**
 * The keys under which Analog's content map can hold a document. Analog replaces the file name with the frontmatter `slug`: in
 * the file's own folder, or below the first content folder when the slug has a slash.
 */
function contentMapKeys(document: DoqDocument, contentDirectory: string): ReadonlySet<string> {
  const base = `src/content/${contentDirectory}/${document.slug}`;
  const keys = [`${base}.md`, `${base}/index.md`];
  const { slug: written } = document.attributes as { slug?: unknown };
  const slug = written === undefined ? '' : String(written);
  if (slug) {
    const file = canonicalFilename(document.sourceFilename, contentDirectory);
    const folder = slug.includes('/') ? `src/content/${contentDirectory.split('/')[0]}` : file.slice(0, file.lastIndexOf('/'));
    keys.push(`${folder}/${slug}.md`.replace(/\/{2,}/g, '/'));
  }
  return new Set(keys.map(key => key.normalize('NFC')));
}

/** Analog percent-encodes the file name in its content map (`instalaci%C3%B3n.md`), and macOS can store accents decomposed. */
function canonicalFilename(filename: string, contentDirectory: string): string {
  let normalized = filename.replace(/\\/g, '/');
  try { normalized = decodeURI(normalized); } catch { /* A literal percent sign in a folder name. */ }
  normalized = normalized.normalize('NFC');
  const marker = `src/content/${contentDirectory}/`;
  const index = normalized.lastIndexOf(marker);
  return index < 0 ? normalized : normalized.slice(index);
}
