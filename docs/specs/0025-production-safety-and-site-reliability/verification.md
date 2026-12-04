# Verification — 0025 production safety and site reliability

## Test cases

| Case       | Acceptance | Checks                                                | Result  |
| ---------- | ---------- | ----------------------------------------------------- | ------- |
| UNIT-014   | AC-001     | Ownership, refusals, migration, failure injection     | PASS    |
| UNIT-250   | AC-001     | Rollback when the final rename fails                  | PASS    |
| MANUAL-001 | AC-002     | `pnpm verify:types`                                   | PASS    |
| UNIT-251   | AC-004     | HTTP, sitemap and head expectations                   | PASS    |
| UNIT-252   | AC-004     | Production and preview environments                   | PASS    |
| E2E-252    | AC-003     | Missing document reached on the client                | PASS    |
| MANUAL-002 | AC-003     | `pnpm verify:site` (production and preview)           | PASS    |
| E2E-253    | AC-005     | Social tags across navigation, Back and Forward       | PASS    |
| MANUAL-003 | AC-006     | The checker against the live site before this change  | PASS    |
| UNIT-253   | AC-007     | No peer exception; bounded Angular 22 line            | PASS    |
| MANUAL-004 | AC-007     | Consumers, compat and cross-browser suites            | PASS    |
| UNIT-254   | AC-008     | Tier documentation                                    | PASS    |
| UNIT-255   | AC-008     | Accepted signature changes are exact                  | PASS    |
| E2E-254    | AC-009     | Search status, heading focus, RTL reflow              | PASS    |
| MANUAL-005 | AC-009     | VoiceOver and NVDA sessions                           | NOT RUN |
| MANUAL-006 | AC-010     | `pnpm perf:scale --sizes=100,1000`                    | PASS    |
| MANUAL-007 | AC-011     | Release documents against npm and GitHub              | PASS    |
| E2E-250    | AC-012     | Install command and compact navigation at five widths | PASS    |
| E2E-251    | AC-012     | Demo link and expanded playground                     | PASS    |

## Executed commands

Local, macOS, Node 22.23.1, pnpm 10.18.3, `PW_CHANNEL=chrome` (installed Chrome for the Chromium suites).

- Final `PW_CHANNEL=chrome pnpm quality:gate --adoption` from a clean `apps/*/dist`: all 35 steps PASS in one run (unit 596, components 198 + 27, contract 128, Chromium 290 with 1 skipped, Firefox/WebKit 349 with 1 skipped, both compatibility lines, bundle impact, four adoption proofs).
- Earlier runs that did not pass, in order:
  - Contract suite: three tests encoded the previous `route/index.html` layout and a sitemap without `/examples`; updated to the intended output.
  - `perf:check`: Turborepo restored its cache over a `dist` that held assets from the other site environment. A clean `dist` fixed it. It also showed that `staticPages` reported 1 with the `route.html` layout, which made that budget vacuous; `scripts/perf.ts` now counts every page.
  - Firefox: two intermittent showcase failures (a locale link clicked right after load did not navigate; search still reported "Searching…" at the 5 s timeout). Both specs then passed 208/208 repeated runs. Not changed; they can recur under load.
  - Firefox DX-014: the test moved on while the page was still loading its content chunk, because prerendered HTML satisfied its assertions at once. It now waits for the network to settle, so it also really waits for hydration (30/30 repeated runs).
  - `verify:adoption:existing`: the known upstream Analog AOT race (finding F8); `doq doctor --build` detected it. Not retried or suppressed.
  - One run was cut off when the volume holding the repository was disconnected; its results were discarded.
- `DOQ_SITE_ENV=preview`: build, `docs:check`, `verify:site`, `perf:check`, contract and the site E2E specs PASS. This path first exposed that Turborepo hid the variable (`UNIT-256`).
- `pnpm perf:scale --sizes=100,1000 --navigations=8`: both build; numbers in `docs/roadmap/1.0-readiness.md`.
- `node scripts/site-check.ts --url=https://doqs.andersseen.dev` (before deployment of this change): FAIL with missing sitemap, canonicals and social URL tags, 308 on documentation URLs and 200 for unknown URLs. This is the negative control, not a result for this change.
- Audit reproduction outside the repository: published 0.15.0 deleted `pagefind/other.txt`; the 0.16.0 tarball refused and kept it.
- Independent npm consumer (sources of an initialized app, tarball, `npm install` with default peer checks): `doq` 0.16.0, `doctor`, build with indexing, `doctor --build`, repeated indexing, refusal on an added file; in Chrome the prerendered heading node survived hydration, navigation, Back and search worked, no console error or warning. `doq init` was a dry run on this already initialized app, and `doq-api` was only invoked for help there (generation is covered by the pnpm consumers).

## Finding closure

| Finding     | Status                                      | Evidence                         | Remaining limitation                                                                                                     |
| ----------- | ------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| F1          | FIXED                                       | UNIT-014, UNIT-250, reproduction | Replacement is two renames, not atomic; Windows junction behavior of the new tests is checked only if CI runs them there |
| F2          | FIXED in the artifact                       | MANUAL-002, E2E-252              | PRODUCTION HTTP NOT RUN until merged and deployed                                                                        |
| F3          | FIXED in the artifact                       | UNIT-252, MANUAL-002             | PRODUCTION HTTP NOT RUN (preview HTTP PASS)                                                                              |
| F4          | FIXED in the artifact                       | E2E-253, MANUAL-002              | As above; the site has no localized guide to check                                                                       |
| F5          | FIXED                                       | MANUAL-001                       | None                                                                                                                     |
| F6          | DOCUMENTED LIMITATION                       | UNIT-254, UNIT-255               | Internal names stay importable                                                                                           |
| F7          | NOT RUN (human testing)                     | E2E-254                          | VoiceOver and NVDA remain a 1.0 blocker                                                                                  |
| F8          | UPSTREAM LIMITATION / DOCUMENTED LIMITATION | MANUAL-006                       | Live SSR status was not re-reproduced; the build race stays detected, not prevented                                      |
| F9          | FIXED                                       | MANUAL-007                       | Dated historical notes remain, labelled as history                                                                       |
| F10         | FIXED                                       | E2E-250, E2E-251                 | 200%/400% zoom approximated by equivalent CSS widths                                                                     |
| Extended CI | FIXED                                       | UNIT-253, MANUAL-004             | Angular 22.2+ not verified (upstream)                                                                                    |

## Remaining limitations

- VoiceOver/Safari and NVDA/Windows: NOT RUN.
- Production HTTP verification: NOT RUN; the new deploy steps run from `main` after merge.
- Hosted CI and extended CI on pull request 52: all 14 checks passed, including Linux Firefox/WebKit (349), both Windows jobs and the four adoption proofs.
- PREVIEW HTTP PASS: `node scripts/site-check.ts --env=preview --url=https://1590484a.doq-site-75j.pages.dev` against the preview of the first pull request commit (45 pages), run by hand.
- Angular 22 with Zone.js and Angular 22.2+: not verified.
