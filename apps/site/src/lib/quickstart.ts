// Complete files shown on the landing page. `scripts/init-consumer.ts` copies them into a new application and builds it, so
// they must work exactly as written. Build-safe: no Angular imports.
export interface QuickstartFile {
  readonly id: string;
  readonly tab: string;
  readonly file: string;
  readonly code: string;
}

export const quickstartFiles: readonly QuickstartFile[] = [
  {
    id: 'paths',
    tab: 'Shared paths',
    file: 'src/doq.paths.ts',
    code: `// shared by vite.config.ts, so no Angular components here
export const doqPaths = {
  contentDirectory: 'docs', // src/content/docs
  basePath: '/docs',
} as const;`,
  },
  {
    id: 'analog',
    tab: 'Analog prerender',
    file: 'vite.config.ts',
    code: `// Analog 3; Analog 2.9 has no separate angular() and nitro() plugins
import { defineConfig } from 'vite';
import analog from '@analogjs/platform';
import angular from '@analogjs/vite-plugin-angular';
import nitro from '@analogjs/vite-plugin-nitro';
import { doqPrerenderRoutes } from '@doqs/analog/config';
import { doqDeterministicMarkdown } from '@doqs/analog/vite';
import { doqPaths } from './src/doq.paths';

export default defineConfig({
  resolve: { mainFields: ['module'] },
  plugins: [
    analog({
      ssr: true,
      static: true,
      content: { highlighter: 'prism' },
      prerender: { routes: async () => ['/', ...doqPrerenderRoutes(doqPaths)] },
    }),
    angular(),
    nitro(),
    doqDeterministicMarkdown(),
  ],
});`,
  },
  {
    id: 'providers',
    tab: 'Angular providers',
    file: 'src/app/app.config.ts',
    code: `import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideContent, withMarkdownRenderer } from '@analogjs/content';
import { provideFileRouter, withExtraRoutes } from '@analogjs/router';
import { defineDoqConfig, doqRoutes, provideDoq } from '@doqs/analog';
import { doqPaths } from '../doq.paths';

const doqConfig = defineDoqConfig({ ...doqPaths });

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideFileRouter(withExtraRoutes(doqRoutes(doqConfig))),
    provideHttpClient(),
    provideClientHydration(withEventReplay()),
    provideContent(withMarkdownRenderer()),
    provideDoq(doqConfig),
  ],
};`,
  },
];
