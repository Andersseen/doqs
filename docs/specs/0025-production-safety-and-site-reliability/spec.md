# 0025 — production safety and site reliability

## Problem

An independent audit of `main` at `3dd0850` (0.15.0) reported ten findings, F1–F10, and the weekly extended CI failed four Mondays in a row. Re-checked on 2026-12-04: `doq-search` deletes its output directory before indexing; `doqRoutes()` reads keys its type rejects; the live site answers unknown URLs with the homepage and 200, serves HTML as `sitemap.xml`, has no canonical URL and redirects documentation URLs; documentation pages carry the homepage's social metadata; Angular 22 consumers no longer install with strict peers (now also failing pull request CI).

## Consumer impact

`doq-search` is stricter: it refuses to replace a directory it did not write, and a surviving pre-0.16 bundle needs `--migrate-legacy` once. `doqRoutes()` accepts more literal configuration. Nothing else changes for library consumers.

## Scope

Findings F1–F10 and the extended CI failure, released as 0.16.0.

## Non-goals

1.0; removing exports; fixing Analog's live SSR status or build race; optimizing frontmatter bundling; a server or Worker for the website.

## Requirements

- **REQ-001** (F1) The indexer never deletes a file it does not own and keeps the working index when a run fails.
- **REQ-002** (F5) The published `doqRoutes()` type accepts every key the function reads and still rejects unknown keys.
- **REQ-003** (F2) The static website answers 404 with a usable page for missing documents and assets, and 200 for every canonical URL.
- **REQ-004** (F3) A production build always has a sitemap and one canonical per page; a preview claims neither and is not indexable.
- **REQ-005** (F4) Social metadata matches each page's title and description, prerendered and after client navigation.
- **REQ-006** Deployments and builds are verified over HTTP, and local, preview and production evidence are kept distinct.
- **REQ-007** (extended CI) Generated consumers install with strict peers and no peer exception.
- **REQ-008** (F6) Every export's stability tier is documented and enforced, and the upgrade from the previous release is tested on the packed package.
- **REQ-009** (F7) Accessibility evidence is extended where a gap exists; human testing that was not performed is recorded as NOT RUN.
- **REQ-010** (F8) Operational limits are measured and stated, including 100 and 1000 documents.
- **REQ-011** (F9) Release and readiness documents state the current published and deployed state.
- **REQ-012** (F10) At narrow widths the install command is early, readable and copyable, and secondary navigation is compact.

## Acceptance cases

- **AC-001** [REQ-001] Foreign, mixed, edited, legacy, symlinked and traversing outputs are refused with nothing changed; injected failures keep the old index; the audit's `other.txt` survives.
- **AC-002** [REQ-002] Against the tarball under TypeScript 5.9 and 6.0 (NodeNext, Bundler), literal `unmatched`/`i18n` compile, `basePth` fails, and calls that compiled on 0.15.0 still compile.
- **AC-003** [REQ-003] On `wrangler pages dev`, canonical routes answer 200 and unknown routes and assets answer 404 with the not-found page; a missing document reached on the client is `noindex` without canonical.
- **AC-004** [REQ-004] The sitemap equals the prerendered pages, each with exactly one matching canonical; a preview has none and `noindex`; an invalid origin fails the build.
- **AC-005** [REQ-005] `og:*` and `twitter:*` equal title and description in served HTML and across navigation, Back and Forward.
- **AC-006** [REQ-006] `verify:site` fails against the audited behavior, runs in CI, and the deploy workflow repeats it over HTTP.
- **AC-007** [REQ-007] Angular 22 consumers install with strict peers, build, and pass the browser suites in Chromium, Firefox and WebKit.
- **AC-008** [REQ-008] A test fails when a tier or its documentation drifts; the upgrade from 0.15.0 compiles.
- **AC-009** [REQ-009] Browser checks cover search status, heading focus and right-to-left reflow; the manual protocol records NOT RUN.
- **AC-010** [REQ-010] Measurements for 100 and 1000 documents are recorded.
- **AC-011** [REQ-011] No document names 0.13 as current or 0.14 as pending.
- **AC-012** [REQ-012] At 320, 390, 640, 768 and 1280 px, light and dark, the command is unclipped and copies by keyboard without horizontal page overflow.

## Public API impact

Additive: `IndexDoqSearchOptions.migrateLegacy`, `doq-search --migrate-legacy`, and a widened `doqRoutes()` parameter type recorded in `public-api.stability.json` (`acceptedSignatureChanges`). Intentional behavior change: `doq-search` refuses to replace directories it does not own.

## Compatibility

Peer ranges and Node ranges are unchanged. Repository verification of Angular 22 moves from "latest 22" to `~22.1.0` because of an upstream toolchain defect.
