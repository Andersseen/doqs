import { inject, Injector, isDevMode, PLATFORM_ID, runInInjectionContext } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { DOQ_I18N_ADAPTER, DoqCatalog, DoqConfig, DoqDocument, findDoqCatalog, getDoqCatalogs, normalizeDoqPathsFull } from '@doqs/analog/config';
import { injectDoqDocuments } from './doq-catalog';

/** `href` of an anchor in rendered Markdown. Markup inside code is escaped there, so it is never an anchor. */
const ANCHOR_HREF = /(<a\b(?:"[^"]*"|'[^']*'|[^'">])*?\shref=)(?:"([^"]*)"|'([^']*)')/gi;
/** A relative path to a Markdown file. Absolute paths and URLs stay as written: they can be files the site serves. */
const RELATIVE_MARKDOWN = /^(?![a-z][a-z0-9+.-]*:|\/|#|\?)([^?#]+\.md)([?#].*)?$/i;

/** `target` from the folder of `file`, both below `src/content`; undefined when it leaves that directory. */
export function resolveContentPath(file: string, target: string): string | undefined {
  const parts = file.split('/').slice(0, -1);
  for (const part of target.split('/')) {
    if (part === '' || part === '.') continue;
    if (part !== '..') parts.push(part);
    else if (parts.pop() === undefined) return undefined;
  }
  return parts.join('/').normalize('NFC');
}

/** Replaces links to Markdown files with what `resolve` returns; a link it cannot resolve stays as written. */
export function rewriteMarkdownLinks(html: string, resolve: (target: string) => string | undefined): string {
  if (!/\.md["'?#]/i.test(html)) return html;
  return html.replace(ANCHOR_HREF, (tag, open: string, double: string | undefined, single: string | undefined) => {
    const match = RELATIVE_MARKDOWN.exec((double ?? single ?? '').replace(/&amp;/g, '&'));
    if (!match) return tag;
    let path = match[1]!;
    try { path = decodeURIComponent(path); } catch { /* A literal percent sign in a file name. */ }
    const url = resolve(path);
    return url === undefined ? tag : `${open}"${`${url}${match[2] ?? ''}`.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`;
  });
}

const contentPath = (filename: string): string => filename.slice(filename.lastIndexOf('src/content/') + 'src/content/'.length).normalize('NFC');

/**
 * Returns a function that turns links between Markdown files into public URLs, with the document catalog the navigation
 * uses. A target missing from the page's language is taken from the default one when `fallback: 'default-locale'` is set.
 * Call from an injection context.
 */
export function injectDoqLinkRewriter(config: DoqConfig): (html: string, source: DoqDocument, catalog: DoqCatalog) => string {
  const injector = inject(Injector);
  const adapter = inject(DOQ_I18N_ADAPTER, { optional: true });
  const report = isPlatformServer(inject(PLATFORM_ID)) || isDevMode();
  const paths = normalizeDoqPathsFull(config);
  const catalogs = getDoqCatalogs(paths);

  const find = (path: string, catalog: DoqCatalog): DoqDocument | undefined => {
    if (!path.startsWith(`${catalog.contentDirectory}/`)) return undefined;
    const documents = runInInjectionContext(injector, () => injectDoqDocuments(config, catalog.version.id, catalog.locale.id || undefined));
    return documents.find(document => contentPath(document.sourceFilename) === path);
  };

  return (html, source, catalog) => rewriteMarkdownLinks(html, target => {
    const file = contentPath(source.sourceFilename);
    const path = resolveContentPath(file, target);
    let document: DoqDocument | undefined;
    if (path !== undefined) {
      for (const candidate of catalogs) document ??= find(path, candidate);
      const original = paths.i18n?.fallback === 'default-locale' && !catalog.locale.default ? findDoqCatalog(catalogs, paths.i18n.defaultLocale, catalog.version.id) : undefined;
      if (!document && original && path.startsWith(`${catalog.contentDirectory}/`)) document = find(original.contentDirectory + path.slice(catalog.contentDirectory.length), original);
    }
    if (!document) {
      if (report) console.warn(`Doq: broken link to "${target}" in src/content/${file}: no such document.`);
      return undefined;
    }
    return adapter && (adapter.ownsRouting || !paths.i18n) ? adapter.localize(document.routePath) : document.routePath;
  });
}
