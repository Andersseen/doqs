// Build-safe: https://llmstxt.org, a plain list of the documentation for coding assistants.
import { canonicalUrl, docsIndex, site, siteLinks } from './site-config';
import type { DocsPage } from './docs-routes';

export function buildLlms(origin: string, pages: readonly DocsPage[]): string {
  const groups = new Map<string, DocsPage[]>();
  for (const page of pages) groups.set(page.group, [...(groups.get(page.group) ?? []), page]);
  const item = (title: string, url: string, text: string) => `- [${title.replace(/[[\]]/g, '\\$&')}](${url})${text ? `: ${text}` : ''}`;
  const sections = [...groups].map(([group, entries]) => [`## ${group}`, '', ...entries.map((page) => item(page.title, canonicalUrl(origin, page.path), page.description))].join('\n'));
  return [
    '# Doqs',
    '',
    `> ${site.description}`,
    '',
    `The npm package is \`@doqs/analog\`. It needs an Angular 21 or 22 application with Analog 2.9 or 3. Start at ${canonicalUrl(origin, docsIndex.path)}.`,
    '',
    sections.join('\n\n'),
    '',
    '## Project',
    '',
    item('Changelog', siteLinks.changelog, 'what changed in each version'),
    item('Source code', siteLinks.github, 'repository and issues'),
    item('npm package', siteLinks.npm, 'published versions'),
    '',
  ].join('\n');
}
