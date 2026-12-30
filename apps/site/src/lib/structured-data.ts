// Build-safe: schema.org data for search engines, one object per page.
import { canonicalUrl, docsIndex, site, siteLinks, titleSeparator } from './site-config';

const context = 'https://schema.org';

/** Structured data of a page, from what its head already says. */
export function structuredData(origin: string, path: string, title: string, description: string, image: string): object {
  const url = canonicalUrl(origin, path);
  const website = { '@type': 'WebSite', name: site.name, url: canonicalUrl(origin) };
  if (path === '/')
    return {
      '@context': context,
      '@graph': [
        { ...website, description },
        { '@type': 'SoftwareSourceCode', name: '@doqs/analog', description, url, image, codeRepository: siteLinks.github, license: siteLinks.license, programmingLanguage: 'TypeScript', runtimePlatform: 'Angular, Analog' },
      ],
    };
  const name = title.replace(`${titleSeparator}${site.name}`, '');
  if (!path.startsWith(`${docsIndex.path}/`)) return { '@context': context, '@type': 'WebPage', name, description, url, image, isPartOf: website };
  return {
    '@context': context,
    '@graph': [
      { '@type': 'TechArticle', headline: name, description, url, image, inLanguage: 'en', isPartOf: website },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Docs', item: canonicalUrl(origin, docsIndex.path) },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
    ],
  };
}

/** JSON that is safe inside a `<script>` element. */
export const scriptJson = (data: object): string => JSON.stringify(data).replace(/</g, '\\u003c');
