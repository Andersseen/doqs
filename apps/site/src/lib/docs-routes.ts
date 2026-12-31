// Node-only (imported by vite.config.ts and tests): the pages of the official documentation, derived from the Markdown files
// with Doqs's own rules so the sitemap, llms.txt and the social images list exactly what the prerenderer generates.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import frontMatter from 'front-matter';
import { doqPrerenderRoute } from '@doqs/analog/config';
import type { DoqPaths } from '@doqs/analog/config';
import { docsIndex, type SitePage } from './site-config';

export interface DocsPage extends SitePage {
  readonly group: string;
  readonly order: number;
}

interface Frontmatter {
  readonly title?: unknown;
  readonly description?: unknown;
  readonly group?: unknown;
  readonly order?: unknown;
  readonly slug?: unknown;
}

function markdownFiles(dir: string, parents: readonly string[] = []): { path: string; relativePath: string; name: string }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path, [...parents, entry.name]);
    return entry.name.endsWith('.md') ? [{ path, relativePath: parents.join('/'), name: entry.name.slice(0, -3) }] : [];
  });
}

/** Every Markdown page below `contentRoot`, in the order of the sidebar. */
export function docsPages(paths: DoqPaths, contentRoot: string): DocsPage[] {
  return markdownFiles(join(contentRoot, paths.contentDirectory))
    .map(({ path, relativePath, name }) => {
      const { title, description, group, order, slug } = frontMatter<Frontmatter>(readFileSync(path, 'utf8')).attributes;
      return {
        path: doqPrerenderRoute({ name, relativePath, attributes: slug === undefined ? {} : { slug } }, paths.basePath),
        title: String(title ?? name),
        description: String(description ?? ''),
        group: String(group ?? 'Guide'),
        order: Number(order ?? 100),
      };
    })
    .sort((a, b) => a.order - b.order || (a.path < b.path ? -1 : 1));
}

/** Index route plus one route per Markdown file below `contentRoot`, sorted. */
export function docsRoutes(paths: DoqPaths, contentRoot: string): string[] {
  return [paths.basePath ?? docsIndex.path, ...docsPages(paths, contentRoot).map((page) => page.path)].sort();
}
