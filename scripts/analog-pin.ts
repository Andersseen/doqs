/**
 * Analog packages used by the generated consumers (consumer.ts, init-consumer.ts, adoption scripts).
 *
 * TEMPORARY. On 2026-10-30 upstream published @analogjs/platform, router and content 2.9.3 without
 * @analogjs/vite-plugin-angular@2.9.3, which platform@2.9.3 requires, so any fresh install of a `^2.9.x` range fails with
 * ERR_PNPM_NO_MATCHING_VERSION. Consumers are installed outside this workspace's lockfile, so they are pinned to the
 * last complete release. Remove this file when `npm view @analogjs/vite-plugin-angular versions` lists 2.9.3 (or later).
 * The supported peer range of @doqs/analog is unchanged.
 */
export const analogPin = '2.9.2';

/** Analog 3, as `npm create analog@latest` installs it: separate plugins, Nitro 3, and the Markdown tools as peers. */
export const analog3Pin = '3.2.1';

export const analog3Dependencies = {
  dependencies: {
    'front-matter': '^4.0.2',
    marked: '^18.0.0',
    'marked-gfm-heading-id': '^4.1.3',
    'marked-highlight': '^2.2.3',
    'marked-mangle': '^1.1.12',
  },
  devDependencies: { '@analogjs/vite-plugin-nitro': analog3Pin },
};

export const analogOverrides = {
  '@analogjs/content': analogPin,
  '@analogjs/router': analogPin,
  '@analogjs/platform': analogPin,
  '@analogjs/vite-plugin-angular': analogPin,
};

/**
 * Angular 22 line used by the generated consumers.
 *
 * From @angular/build 22.2.0 on, its `oxc-parser` / `rolldown` WASM bindings pin prerelease `@emnapi/*@2.0.0-alpha.*`,
 * while the `@napi-rs/wasm-runtime` patch their own range resolves to (1.2.7) no longer accepts those prereleases, so a
 * strict-peer install fails (first seen in the scheduled run of 2026-11-09). 22.1 uses the stable `@emnapi/*@1.x`, needs
 * no exception, and is bounded here so upstream cannot float the disposable consumers onto another combination.
 * Move forward when a newer 22.x installs with `strictPeerDependencies` and no `peerDependencyRules`.
 */
export const angular22Range = '~22.1.0';
