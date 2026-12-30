---
title: Migration and compatibility
description: What has been verified, what has not, and how upgrades behave.
group: Reference
order: 30
---

## Upgrading to 0.18

No configuration has to change. Check these if they apply to you:

- The documentation index lists the pages under a heading per `group`. With one group it looks as before.
- In the sidebar only groups are in capitals. If your CSS restyles `.doq-nav-group`, the text styles are now on its `summary`.
- An archived version without Markdown stops the build and names the folder. Before, it published empty documentation.
- To use images stored next to a page, add `doqContentImages()` to `vite.config.ts`: see [Images](/docs/guides/writing-markdown#images).
- `doq doctor` reports frontmatter values that YAML changes, such as `title: 1.10`.

## Upgrading to 0.17

- Analog 3 (3.2.1 or later) is supported next to Analog 2.9; nothing changes in the Doqs configuration. Move the application with Analog's own migration, which adds the `angular()` and `nitro()` plugins, and keep `doqDeterministicMarkdown()`: the heading race exists in Analog 3 too.

- The accessible name of each copy button now ends with the name of its block, such as `app.config.ts`. Tests of your site that look for the old exact name need the longer one.
- On narrow screens the heading list starts folded, and its links are inside `.doq-toc-links`: CSS written for `.doq-toc > a` needs `.doq-toc a`.
- Relative links between Markdown files now work. `doq doctor` lists the ones whose target does not exist.

## Upgrading to 0.16

- `doq-search` no longer deletes its output directory. If a bundle from 0.15 or earlier survives between your builds, run once with `--migrate-legacy`. A directory with other files in it is refused: move them out.
- The parent of the site directory must be writable (the index is staged there).
- `doqRoutes()` accepts `unmatched`, `i18n` and `contentDirectory` literals; no change is needed to existing calls.
- Angular 22: this repository verifies 22.1. A fresh strict-peer install with `@angular/build` 22.2 or later currently fails on an upstream `@emnapi` prerelease pin that does not involve Doqs.

## Verified environments

| Environment | Evidence |
| --- | --- |
| Angular 21.2, TypeScript 5.9, Analog 2.9 | Unit, component, contract, end-to-end and tarball-consumer suites |
| Angular 22.1, TypeScript 6.0, Analog 2.9 | A focused smoke suite against the packed tarball: strict peers, `doq-api check`, `doq-search`, prerender, hydration, navigation, search, versions |
| Angular 22.1, TypeScript 6.0, Analog 3.2.1 | The same smoke suite, a newly initialized application loaded in Chromium, and repeated builds with and without `doqDeterministicMarkdown()` |
| Zoneless Angular | Both environments run without Zone.js |
| Zone.js (Angular 21) | The embedded consumer with `zone.js` and `provideZoneChangeDetection()`: routing, playground inputs and outputs, search, versions, hydration |
| Real sites | Angular Movement and Volt UI, built with Doqs pages at their original URLs (disposable clones, Angular 22, zoneless) |
| Windows (Node tooling) | Content generation and API checks on CRLF sources, junctions and paths with spaces, in CI; browsers on Windows are not tested |
| Chromium, Firefox, WebKit | Engine-dependent journeys; the full suite runs in Chromium |

Node.js `^20.19 || ^22.12 || >=24`.

## Documentation hydration

Since 0.14, the document route resolves its Markdown before `DoqDocsComponent` creates its first view. On a direct production load, Angular hydrates the prerendered documentation root, article and heading in place; the browser tests verify node identity rather than only comparing final HTML. The checks cover Showcase A and B, the official site, Spanish and Arabic RTL catalogs, an archived version, and packed Angular 21 embedded/docs-first and Angular 22 embedded consumers. Client navigation, Back/Forward, focus and the unknown-page state are covered separately.

Hydration does not prevent the intermittent upstream Analog client/SSR compilation race described in the changelog. `doq doctor --build` detects a bundle that needs an unavailable Angular JIT compiler. A live Analog server needs [one provider](/docs/operations/deployment-and-ci#a-live-server-and-404) to answer 404 for an unknown page.

## Not verified

- Zone.js on Angular 22.
- Unsupported Angular/Analog/Vite combinations beyond the tested matrix.
- Screen-reader output, Windows high-contrast themes and WCAG certification.
- Mobile browsers beyond viewport emulation.

Peer ranges are not widened without testing. `doq doctor` reports a version outside the declared range as a failure and a range it cannot evaluate as `UNKNOWN`.

## Upgrading

Configuration objects from earlier releases keep working unchanged. Search, versioning, API generation and the Vite helper are opt-in. Each release's changes are in the [changelog](https://github.com/Andersseen/doqs/blob/main/packages/doq/CHANGELOG.md).

## Migrating an existing documentation area

Either mount Doqs under a different `basePath` (for example `/handbook`) while existing `/docs` routes keep working and switch later, or mount it on the existing prefix with `unmatched: 'continue'` and replace pages at their own URLs one by one. See _Adopting Doqs in an existing library site_. The repository's migration guide walks through an Angular Movement example.

## Stability

Doqs is pre-1.0. The public surface is listed on the [public API page](/docs/reference/public-api) with its stability intent; removals are preceded by deprecation and noted in the changelog.
