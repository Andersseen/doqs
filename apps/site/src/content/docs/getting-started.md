---
title: Getting started
description: Add Markdown documentation to an existing Angular and Analog application in a few minutes.
group: Start here
order: 1
---

Doqs adds a documentation region to an Angular application that already uses [Analog](https://analogjs.org). Your header, footer, router, theme and components stay yours; Doqs supplies the Markdown routes, sidebar, table of contents and optional static search.

## Install the packages

Run this in your Analog application, with your package manager:

::demo[install-command]

> [!NOTE]
> Doqs does not create an Angular project. No Analog application yet? See [Not using Analog yet?](#not-using-analog-yet)

> [!IMPORTANT]
> `npm create analog@latest` installs Analog 3, which needs `@doqs/analog` 0.17 or later. Doqs 0.16 and earlier support Analog 2.9 only: with Analog 3 the build succeeds and every page renders as not found.

## Quick path

:::steps

1. **Install** the packages above in your Analog application.

2. **Scaffold the documentation files** with the CLI that ships in the package. Nothing is overwritten; add `--dry-run` first to preview. The commands here use pnpm; with npm replace `pnpm exec` with `npx --no` and `pnpm build` with `npm run build`, with Yarn use `yarn exec` and `yarn build`. Keep the `--no`: without it, and without `@doqs/analog` installed, `npx doq` downloads and runs an unrelated package named `doq`.

   ```bash
   pnpm exec doq init --dry-run
   pnpm exec doq init
   ```

3. **Connect what the CLI printed.** `doq init` creates `src/doq.paths.ts` and two Markdown pages, then lists the remaining edits to `vite.config.ts`, your Angular providers and your global stylesheet as exact snippets. See [Analog configuration](/docs/analog-configuration).

4. **Check the result and build.**

   ```bash
   pnpm exec doq doctor
   pnpm build
   ```

:::

`doq init` reports **Scaffold complete** when the files exist and **Integration complete** only when it can see every required connection in your project. They are different things: generated files do not render until the providers, prerender routes and stylesheet are connected.

## Not using Analog yet?

- **New project:** create one with `npm create analog@latest`, then follow the steps above inside it.
- **Existing Angular CLI application:** Analog publishes a [migration guide](https://analogjs.org/docs/guides/migrating) with a schematic that changes your build to Vite. Do that first, check that your application still works, then add Doqs.
- **You would rather not use Analog:** Doqs needs it. [Is Doqs for you?](/docs/is-doqs-for-you) names tools that do not.

## What you get

- Routes for every Markdown file below `src/content/docs`, mounted at `/docs` ([embedded](/docs/guides/embedded-documentation)) or at `/` ([docs-first](/docs/guides/docs-first-applications)).
- A sidebar grouped by frontmatter, a table of contents, previous and next links and a mobile drawer.
- Static prerendering through Analog, so every page ships as HTML and hydrates.
- Optional Pagefind search, versioned documentation, generated API reference pages and live Angular components inside Markdown. None of them is needed to display Markdown.

## Next steps

- [Installation](/docs/installation): packages, supported versions and optional dependencies.
- [The doq CLI](/docs/cli): `doq init` and `doq doctor` in detail.
- [Writing Markdown](/docs/guides/writing-markdown): frontmatter, groups, ordering and slugs.
