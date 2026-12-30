---
title: Troubleshooting
description: Common integration problems and the doq doctor findings that point to them.
group: Operations
order: 22
---

Start with `pnpm exec doq doctor`. Each finding names the file and the fix.

## The documentation is unstyled

The stylesheet is not imported. Add `@import '@doqs/analog/styles.css';` to your global stylesheet. Doctor reports this as `Doqs stylesheet`.

## `/docs` returns 404

- The paths file and the Angular providers disagree: pass the same `doqPaths` to `defineDoqConfig()` in the app and to `doqPrerenderRoutes()` in `vite.config.ts`.
- `doqRoutes(doqConfig)` is not passed to `withExtraRoutes()`.
- On static hosting, the route was not prerendered. Run `doq doctor --build`.

## `The injectable 'PlatformLocation' needs to be compiled using the JIT compiler`

`vite.config.ts` imports `doqPrerenderRoutes` from `@doqs/analog`. With Analog 3 that only works when the import comes after the one of `@analogjs/vite-plugin-angular`. Import it from `@doqs/analog/config`, which works in any order. Doctor reports this as `Doqs imports in the Vite configuration`.

## The build succeeds but writes no pages

With Analog 3, `angular()` and `nitro()` must be in `plugins` next to `analog()`; see [Analog configuration](/docs/analog-configuration). Doctor reports this as `Angular and Nitro plugins (Analog 3)`.

## `version "…" has no Markdown documents`

`versioning.archives` names a content folder that is missing or has no Markdown. Add the files, or remove that version.

## `doqDeterministicMarkdown: no "analogjs-content-file" plugin`

The helper found no Analog Markdown plugin. Place it after `analog()` in the same Vite configuration, or remove it if you do not render Markdown through `@analogjs/platform`. [Details](/docs/operations/deterministic-vite-plugin).

## Duplicate public route

Two documents resolve to one URL. The error names both files; change one `slug` or file name.

## Invalid `contentDirectory` or `basePath`

`contentDirectory` is a folder below `src/content` (`docs`, never `..`). `basePath` starts with `/` and has no `..` segments; use `/` only for a [docs-first application](/docs/guides/docs-first-applications).

## Search shows "unavailable"

The index is missing. Run `doq-search index <output dir>` after the build, and install `pagefind`. Under `vite dev` no index exists.

## A demo says it is not registered

The id in `::demo[id]` or `demo:` is not a key of `demos` in `defineDoqConfig()`. Ids are case-sensitive.

## A page is empty or shows the not-found message after a successful build

Analog writes the page even when rendering it failed, and the build still exits `0`. `doq doctor --build` reports the affected routes as `Prerendered pages contain their document`; the cause is in the build log, on the lines that start with `Doq:`.

## `doq-api` stops before writing

The output folder is outside the content folder, contains files `doq-api` did not create, or contains an edited generated page. Choose an empty `--out` folder inside the content folder.

## Peer version failures

Doctor compares the installed Angular, RxJS and other peers with the ranges `@doqs/analog` declares. Install versions inside the range, or see [compatibility](/docs/reference/migration-and-compatibility).

## The page shows but is not interactive: `JIT compiler unavailable`

The build succeeded and the static HTML is correct, but in the browser the console shows `ERROR Error: JIT compiler unavailable` and the page does not hydrate. A component of the application was emitted with plain decorators instead of compiled ahead of time, so Angular would need a compiler that a production bundle (rightly) does not contain. `doq doctor --build` reports it as `Browser bundles compiled ahead of time`.

This is an intermittent defect of `@analogjs/vite-plugin-angular` before 2.9.4, with and without Doqs: the client and server builds run at the same time and share compilation output that the first one to finish clears, so a module transformed afterwards is skipped without a warning. It depends on timing and machine load.

Fix it in one of two ways, then delete `dist` and build again:

- Update the `@analogjs/*` packages to 2.9.4 or later, or to Analog 3. Those versions wait for both builds. This is the better fix.
- If you must stay on an earlier version, add `doqSequentialBuilds()`. It builds the client and the server one after the other and needs Vite 7 or later.

```ts
import { doqDeterministicMarkdown, doqSequentialBuilds } from '@doqs/analog/vite';

// plugins: [analog({ ... }), doqDeterministicMarkdown(), doqSequentialBuilds()]
```

Do not add `@angular/compiler` to the application to silence the error. In CI, run `pnpm exec doq doctor --build` after the build so the build fails instead of shipping.
