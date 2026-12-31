---
title: Public API
description: The exports, binaries and styles of @doqs/analog, with their intended stability.
group: Reference
order: 31
---

Everything exported by the published package is covered by the automated public-API check, which compares the packed package's declarations with a committed report. Being importable is not the same as being supported: the tier below says what you may depend on.

## Compatibility expectations

- **Before 1.0** (now): stable and advanced exports are kept compatible between minor releases wherever possible, and any change is announced in the changelog. Internal exports may change or disappear in any minor release.
- **From 1.0**: breaking changes to stable and advanced exports happen only in a major release, deprecations live at least one minor, and `@doqs/analog/config` keeps its names. Internal exports stay outside that promise.

## Import paths

| Path | Runs in | Use |
| --- | --- | --- |
| `@doqs/analog/config` (**recommended for configuration**) | Browser, server and build | `defineDoqConfig`, `provideDoq`, `doqPrerenderRoutes`, `DOQ_CONFIG` and the configuration types. Imports only `@angular/core`; safe in a `vite.config.ts`, a script or an eagerly loaded file |
| `@doqs/analog` (**recommended for UI and routing**) | Browser and server | `doqRoutes`, `DoqShellComponent`, …. Re-exports every configuration name for compatibility, so 0.10 imports keep working |
| `@doqs/analog/vite`, `/search-index`, `/api-reference`, `/content` | Node only | Build tooling; never import them from browser code |
| `@doqs/analog/styles.css` | Stylesheet | Default styles and `--host-docs-*` tokens |

## Stability tiers

Every export of the browser entries is classified in `packages/doq/public-api.stability.json`, and a test fails when an export has no tier:

- **Stable**: covered by SemVer at 1.0. The names in this page's tables below.
- **Advanced**: supported and documented, may gain members.
- **Internal**: exported because Doqs's own entries or tests need it. Importable, no guarantee; do not build on it.
- **Deprecated**: `DoqButtonDemoComponent`, an example of the pilot. It keeps working through 0.x and 1.x and is removed only in a major release. Register your own components with `DoqConfig.demos`.

### Advanced exports

`DOQ_CONFIG`, `DoqCatalog`, `DoqControlValue`, `DoqDocument`, `DoqDocumentAttributes`, `DoqExcerptSegment`, `DoqI18n`, `DoqLocaleLink`, `DoqLocaleSwitcherComponent`, `DoqPlaygroundValues`, `DoqPrerenderContentRoute`, `DoqResolvedI18n`, `DoqResolvedLocale`, `DoqResolvedPaths`, `DoqResolvedSearchConfig`, `DoqResolvedVersioning`, `DoqSearchResult`, `DoqSelectOption`, `DoqVersion`, `DoqVersionLink`, `assertDoqSlugAvailable`, `createDoqStaticI18nAdapter`, `doqLocaleLinks`, `doqReservedSegments`, `findDoqCatalog`, `formatDoqMessage`, `getDoqCatalogs`, `joinDoqLocalePath`, `normalizeDoqI18n`, `normalizeDoqPaths`, `normalizeDoqPathsFull`, `unlocalizedLocale`.

### Internal exports

`DEFAULT_DOQ_SEARCH_BUNDLE_PATH`, `DEFAULT_DOQ_VERSION_SEGMENT`, `DOQ_CALLOUT_TYPES`, `DOQ_DEFAULT_PREVIEW_SIZES`, `DOQ_INLINE_DEMO_PATTERN`, `DOQ_INLINE_PLAYGROUND_PATTERN`, `DOQ_PLAYGROUND_EVENT_LIMIT`, `DOQ_VERSION_FILTER`, `DoqCalloutType`, `DoqContentSegment`, `DoqDocsComponent`, `DoqDocumentSegment`, `DoqIndexComponent`, `DoqParsedInput`, `DoqPlaygroundComponent`, `DoqPlaygroundEvent`, `DoqPlaygroundSegment`, `DoqRichSegment`, `DoqSearchComponent`, `DoqTab`, `DoqTabsComponent`, `DoqVersionSwitcherComponent`, `PagefindFragment`, `appendDoqEvent`, `assertDoqSlugNotReserved`, `createLatestGate`, `doqCanonicalUrl`, `doqPrerenderRoute`, `doqVersionLinks`, `excerptSegments`, `formatDoqEventPayload`, `getDoqVersions`, `initialDoqValues`, `joinDoqPath`, `mapPagefindFragment`, `normalizeContentDirectory`, `normalizeDoqDocument`, `normalizeDoqSearchConfig`, `normalizeDoqVersioning`, `normalizeSearchResultUrl`, `parseDoqContent`, `parseDoqControlText`, `parseDoqDocument`, `sortDoqDocuments`, `splitDoqInlineDemos`, `validateDoqPlaygrounds`.

## Configuration and routing

| Export | Kind | Intent |
| --- | --- | --- |
| `defineDoqConfig(config)` | function | Stable |
| `provideDoq(config)` | function | Stable |
| `doqRoutes(config?)` | function | Stable. Accepts `basePath`, `contentDirectory`, `routeParam`, `versioning`, `i18n` and `unmatched`, or the whole `DoqConfig` (the literal type was completed in 0.16) |
| `doqPrerenderRoutes(paths)` | function | Stable |
| `DoqConfig`, `DoqPaths`, `DoqSlots`, `DoqPresentation`, `DoqIndexOptions`, `DoqDemoRegistry` | types | Stable |
| `DoqLandmark` and `DoqConfig.landmark` (`'document'` \| `'host'`) | type, option | Stable (0.11): who renders the page's `main` |
| `DoqUnmatched` and `DoqConfig.unmatched` (`'not-found'` \| `'continue'`) | type, option | Stable (0.11): whether host pages below the base path keep working |
| `DoqSearchConfig`, `DoqSearchResult` | types | Stable |
| `DoqVersioning`, `DoqVersionConfig`, `DoqArchiveConfig` | types | Stable |
| `DoqPlaygroundRegistry`, `DoqPlaygroundDefinition`, `DoqPlaygroundControl` (`DoqBooleanControl`, `DoqStringControl`, `DoqNumberControl`, `DoqSelectControl`, `DoqSelectOption`), `DoqPlaygroundOutput`, `DoqPlaygroundCode`, `DoqPreviewSize` | types | Stable (0.9) |
| `formatDoqUsage(selector, values, options?)` | function | Stable (0.9) |
| `provideDoqI18n`, `DOQ_I18N_ADAPTER`, `DOQ_LOCALE_FILTER`, `DOQ_DEFAULT_MESSAGES` | function, tokens, constant | Stable (0.12): localization |
| `DoqI18nConfig`, `DoqLocaleConfig`, `DoqI18nAdapter`, `DoqMessageKey`, `DoqMessageParams`, `DoqTextDirection` | types | Stable (0.12) |
| `DoqExpandedPreviewMode` | type | Stable (0.15) |

## Components

| Export | Intent |
| --- | --- |
| `DoqDocsComponent`, `DoqIndexComponent` | Internal; use them through `doqRoutes()`, which is stable |
| `DoqShellComponent` | Stable, optional. Renders a plain container when Doqs owns the `main` landmark; `[mainLandmark]` overrides it |
| `DoqPlaygroundComponent` | Internal; rendered for `::playground[id]` |
| `DoqSearchComponent`, `DoqTabsComponent`, `DoqVersionSwitcherComponent` | Internal building blocks |

## Node-only entry points

Never import these in browser code.

| Import | Exports |
| --- | --- |
| `@doqs/analog/vite` | `doqDeterministicMarkdown(options?)`, `doqContentImages()` (0.18), `doqSequentialBuilds()` |
| `@doqs/analog/search-index` | `indexDoqSearch` |
| `@doqs/analog/api-reference` | `generateApiReference`, `checkApiReference`, `buildApiReference`, `DoqApiError` |
| `@doqs/analog/content` (0.10) | `generateContent`, `checkContent`, `buildContent`, `loadContentConfig`, `formatDiagnostic`, `doqContent`, `DoqContentError`, `EXIT_CODES`, `CONFIG_FILE`, and their option and result types (reference: [Content tooling API](/docs/reference/content-api)) |

## Binaries and styles

`doq` (init, doctor, content), `doq-search` (index), `doq-api` (generate, check), and `@doqs/analog/styles.css`.

## Source

The source, with type declarations next to it, is in [packages/doq](https://github.com/Andersseen/doqs/tree/main/packages/doq) of the repository, and the package is on [npm](https://www.npmjs.com/package/@doqs/analog).
