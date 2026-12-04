# Design — 0025 production safety and site reliability

## Existing implementation

`bin/search-index.mjs` ran `rm(outputPath, {recursive, force})` and then indexed in place. `apps/site` emitted a sitemap and canonicals only with `DOQ_SITE_ORIGIN` (a repository variable that was never set), shipped no `404.html` and prerendered `route/index.html`.

## Proposed implementation

**Indexer** (`bin/search-output.mjs`). Refuse links or non-directories on the output path. An existing directory must be empty or hold only files listed with matching SHA-256 in `.doq-search.json`; with the explicit legacy migration, only Pagefind's own file layout. Build and validate in a staging directory beside the site directory, check ownership again, then rename old out and new in, renaming back on failure. This is not atomic: between the two renames the directory is absent. Staging left by an interrupted run is reported, never deleted.

**Site.** `resolveSiteEnvironment()` (production by default, official origin). `public/404.html` switches Cloudflare Pages off its SPA fallback. `autoSubfolderIndex: false` makes canonical slash-less URLs answer 200. `SeoLinks` copies title and description into social tags after every render and, on the server, in `BEFORE_APP_SERIALIZED`, so it follows whichever owner (site or Doqs) wrote them.

**Verification.** `scripts/site-check.ts` against `wrangler pages dev` or a URL.

**Consumers.** Angular 22 pinned to `~22.1.0`, whose toolchain uses stable `@emnapi` 1.x; both former `peerDependencyRules` exceptions are removed.

## Tradeoffs and alternatives

- Deleting only manifest-listed files in place was rejected: it still destroys the working index before the new one exists.
- A name-based rule ("it is called pagefind") was rejected; legacy output needs an explicit flag.
- `--force` was not added.
- For the CI failure: `strictPeerDependencies=false` was rejected; a scoped `allowedVersions` exception was unnecessary once a compatible Angular line existed; overriding `@napi-rs/wasm-runtime` would leave upstream's declared range.
- A Worker for 404s was unnecessary.
- Moving the social tags into Doqs would add public behavior to the library for a host concern.
