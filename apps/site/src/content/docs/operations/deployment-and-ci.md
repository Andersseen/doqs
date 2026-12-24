---
title: Deployment and CI
description: Build a static documentation site, index it for search and run checks in CI.
group: Operations
order: 21
---

Doqs output is static HTML, so any static host works. No permanent server is required.

## Build

```json
"scripts": {
  "build": "vite build && doq-search index dist/analog/public"
}
```

`vite build` prerenders every route that `doqPrerenderRoutes()` returns; `doq-search index` then adds the Pagefind bundle next to the pages. Skip the second command if search is off.

## Static hosting

Serve `dist/analog/public`. Each prerendered route is an `index.html` in its own folder (or `route.html` when Nitro's `prerender.autoSubfolderIndex` is `false`, as Cloudflare Pages prefers), so direct links and refreshes work on any static host. `docs:check` and `doq doctor --build` understand both layouts. URLs that were not generated must answer 404 (on Cloudflare Pages, ship a `404.html`, otherwise unknown URLs get `index.html` with status 200); unknown documentation URLs then show a "page not found" view after in-app navigation.

## Search index safety

`doq-search` replaces only a bundle it wrote itself (`.doq-search.json` lists its files). If your output directory survives between builds and holds a bundle from `@doqs/analog` 0.15 or earlier, run `doq-search index <siteDir> --migrate-legacy` once. Any other file in the directory stops the run and nothing is changed.

## A live server and 404

A static host answers 404 for a page that was not prerendered. With a live server (`static: false`), Doqs sets the status through Angular's `RESPONSE_INIT`, which neither Analog 2.9 nor Analog 3 reads, so an unknown documentation URL shows the "not found" page with status 200. Connect the two in the server configuration:

:::code src/app/app.config.server.ts

```ts
import { ApplicationConfig, inject, mergeApplicationConfig, RESPONSE_INIT } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';
import { RESPONSE } from '@analogjs/router/tokens';
import { appConfig } from './app.config';

const responseInit = () => {
  const response = inject(RESPONSE, { optional: true });
  return response && { set status(code: number) { response.statusCode = code; } };
};

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(), { provide: RESPONSE_INIT, useFactory: responseInit }],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
```

## Checks for CI

:::steps

1. `pnpm exec doq doctor --strict` fails on missing wiring, bad frontmatter, duplicate slugs and unresolved checks.
2. `pnpm build` produces the static site.
3. `pnpm exec doq doctor --build` confirms every documentation route has static HTML that contains its document and, with search enabled, that the Pagefind bundle exists.
4. If you generate API pages, run `pnpm exec doq-api check ...` so a stale reference fails the pull request.

:::

## Canonical URLs

Doqs does not know your origin; that is your application's job. This site's production build writes canonical links and a sitemap for its own domain (`DOQ_SITE_ORIGIN` overrides it), and preview builds are marked `noindex` instead. For versioned sites, `versioning.canonicalOrigin` lets each documentation page declare its own canonical URL.

## Publishing the package

Releases of `@doqs/analog` itself use npm Trusted Publishing from GitHub Actions; no token is stored. The site is deployed to Cloudflare Pages by a separate workflow that uploads the exact static output CI verified.
