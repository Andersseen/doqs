import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import analog from '@analogjs/platform';
import tailwindcss from '@tailwindcss/vite';
import { doqPrerenderRoutes } from '@doqs/analog/config';
import { doqDeterministicMarkdown, doqSequentialBuilds } from '@doqs/analog/vite';
import { doqPaths } from './src/doq.paths';
import { docsPages, docsRoutes } from './src/lib/docs-routes';
import { buildLlms } from './src/lib/llms';
import { buildRobots, buildSitemap, docsIndex, pageMeta, resolveSiteEnvironment, site, socialImagePath, titleSeparator } from './src/lib/site-config';
import { renderSocialImage, type SocialCard } from './src/lib/social-image/social-image';

// Canonical URLs, social URLs and the sitemap: see resolveSiteEnvironment() (DOQ_SITE_ENV, DOQ_SITE_ORIGIN).
const { origin, preview } = resolveSiteEnvironment(process.env);

const contentRoot = join(import.meta.dirname, 'src/content');
const documentationRoutes = docsRoutes(doqPaths, contentRoot);
const documentation = docsPages(doqPaths, contentRoot);

/** The card of every page that can be shared, by the path of its image. */
function socialCards(host: string): Map<string, SocialCard> {
  const card = (path: string, section: string, title: string, description: string): [string, SocialCard] => [
    socialImagePath(path),
    { section, title: title.replace(`${titleSeparator}${site.name}`, ''), description, address: `${host}${path === '/' ? '' : path}` },
  ];
  return new Map([
    card('/', 'Angular 21 and 22 · Analog 2.9 and 3', 'Documentation that lives in your Angular app', 'Markdown pages, live components and search, inside the application you already have.'),
    card('/examples', 'Live examples', pageMeta['/examples']!.title, pageMeta['/examples']!.description),
    card(docsIndex.path, 'Docs', docsIndex.title, docsIndex.description),
    ...documentation.map((page) => card(page.path, page.group, page.title, page.description)),
  ]);
}

function siteMetadata(): Plugin {
  return {
    name: 'doq-site-metadata',
    // Canonical and og:url depend on the page, so they are written per route by the app (see src/app/seo.ts).
    transformIndexHtml: (html) => html.replace('<!-- origin-tags -->', preview ? '<meta name="robots" content="noindex">' : ''),
    generateBundle() {
      if (this.environment.name !== 'client') return;
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobots(origin) });
      if (!origin) return;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: buildSitemap(origin, [...site.routes, ...documentationRoutes]) });
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: buildLlms(origin, documentation) });
      for (const [path, card] of socialCards(new URL(origin).host)) this.emitFile({ type: 'asset', fileName: path.slice(1), source: renderSocialImage(card) });
    },
  };
}

export default defineConfig({
  build: { target: ['es2022'] },
  resolve: { mainFields: ['module'] },
  define: { __DOQ_SITE_ORIGIN__: JSON.stringify(origin ?? ''), __DOQ_SITE_PREVIEW__: JSON.stringify(preview) },
  plugins: [
    analog({
      ssr: true,
      static: true,
      content: { highlighter: 'prism' },
      prerender: { routes: async () => [...site.routes, ...doqPrerenderRoutes(doqPaths)] },
      // Emit /docs/guide as docs/guide.html: Cloudflare Pages then answers the canonical, slash-less URL with 200
      // instead of redirecting it to /docs/guide/.
      nitro: { prerender: { autoSubfolderIndex: false } },
    }),
    // Renders Markdown one file at a time so duplicate-heading ids stay identical between builds.
    doqDeterministicMarkdown(),
    tailwindcss(),
    siteMetadata(),
    // Analog 2.9.2 builds the client and the server at once and can ship an uncompiled page; fixed in 2.9.4.
    doqSequentialBuilds(),
  ],
});
