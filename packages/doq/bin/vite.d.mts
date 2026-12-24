export interface DoqDeterministicMarkdownOptions {
  /** Name of Analog's Markdown plugin. Default `analogjs-content-file`. */
  contentPlugin?: string;
}

/** Minimal structural type of the returned Vite plugin, so the package needs no dependency on Vite. */
export interface DoqVitePlugin {
  name: string;
  enforce: 'pre';
  configResolved(config: { plugins: readonly { name: string }[] }): void;
  load(this: unknown, id: string): unknown;
}

/**
 * A Vite plugin that renders Analog's Markdown files one at a time, so duplicate-heading ids (`usage`, `usage-1`) cannot
 * be corrupted by concurrent renders. Add it next to `analog()` in `vite.config.ts`.
 */
export function doqDeterministicMarkdown(options?: DoqDeterministicMarkdownOptions): DoqVitePlugin;

/** Minimal structural type of the plugin returned by `doqSequentialBuilds()`. */
export interface DoqSequentialBuildsPlugin {
  name: string;
  buildApp(builder: { build(environment: any): Promise<any> }): Promise<void>;
}

/**
 * A Vite plugin that builds the client and SSR environments one after the other. With Analog before 2.9.4 their
 * concurrent builds can ship a component that was never compiled ("JIT compiler unavailable" in the browser). Newer
 * Analog versions do not need it. Requires Vite 7 or later.
 */
export function doqSequentialBuilds(): DoqSequentialBuildsPlugin;
