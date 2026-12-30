import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VoltBadge, VoltCard, VoltCardContent, VoltCardDescription, VoltCardHeader, VoltCardTitle, VoltNativeButton } from '@voltui/components';
import {
  MoveEnterDirective,
  MoveHoverDirective,
  MoveInViewDirective,
  MoveLoopDirective,
  MoveStaggerDirective,
  MoveTapDirective,
  MoveTextDirective,
} from 'angular-movement';
import { LmnArrowRightIcon } from 'lumen-icons/arrow-right';
import { LmnBookOpenIcon } from 'lumen-icons/book-open';
import { LmnCheckBadgeIcon } from 'lumen-icons/check-badge';
import { LmnCodeBracketIcon } from 'lumen-icons/code-bracket';
import { LmnDocumentCheckIcon } from 'lumen-icons/document-check';
import { LmnGithubIcon } from 'lumen-icons/github';
import { LmnPuzzlePieceIcon } from 'lumen-icons/puzzle-piece';
import { CodeBlock } from '../components/code-block';
import { LiveDemo } from '../components/live-demo';
import { SearchButton } from '../components/search-button';
import { SectionHeading } from '../components/section-heading';
import { Terminal, type TerminalStep } from '../components/terminal';
import { siteLinks } from '../../lib/site-config';

/** The whole path, run on a new Analog 3 application; `…` marks lines left out of the real output. */
const steps: readonly TerminalStep[] = [
  { command: 'npm install @doqs/analog' },
  {
    command: 'npx --no doq init',
    output: `  create       src/doq.paths.ts
  create       src/content/docs/introduction.md
  create       src/content/docs/getting-started.md
Scaffold complete.
…`,
  },
  { note: 'paste the snippets it prints into styles.css, app.config.ts and vite.config.ts' },
  {
    command: 'npx --no doq doctor',
    output: `…
PASS    Doqs providers and routes: found in src/app/app.config.ts
PASS    Prerender routes: doqPrerenderRoutes() is used  [vite.config.ts]
33 passed, 0 warning(s), 0 failed, 0 unknown (check manually).`,
  },
  { command: 'npm run build' },
];

/** What else is included, one line each, so the three differentiators above keep the weight. */
const capabilities = [
  ['Search', 'static full-text search, no backend.'],
  ['Versions', 'older releases stay readable at their own URLs.'],
  ['Languages', 'one Markdown folder per language, with right-to-left support.'],
  ['Theme', 'your CSS tokens; Doqs sets no global styles.'],
  ['Slots', 'your own components on the index and after every page.'],
] as const;

const playgroundSource = `---
title: Enter animations
---

Change the settings and watch it enter:

::playground[movement-enter]`;

const demoDirective = `## Try it

::demo[enter-animation]`;

const sourceDirective = `::source{file="src/button.ts" region="usage" title="button.ts"}`;

const apiCommand = `pnpm exec doq-api generate --entry src/public-api.ts
pnpm exec doq-api check --entry src/public-api.ts`;

@Component({
  imports: [
    RouterLink,
    VoltBadge,
    VoltCard,
    VoltCardContent,
    VoltCardDescription,
    VoltCardHeader,
    VoltCardTitle,
    VoltNativeButton,
    MoveEnterDirective,
    MoveHoverDirective,
    MoveInViewDirective,
    MoveLoopDirective,
    MoveStaggerDirective,
    MoveTapDirective,
    MoveTextDirective,
    LmnArrowRightIcon,
    LmnBookOpenIcon,
    LmnCheckBadgeIcon,
    LmnCodeBracketIcon,
    LmnDocumentCheckIcon,
    LmnGithubIcon,
    LmnPuzzlePieceIcon,
    CodeBlock,
    LiveDemo,
    SearchButton,
    SectionHeading,
    Terminal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main id="main">
      <section class="hero relative isolate overflow-hidden" aria-labelledby="hero-title">
        <div class="hero-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true"></div>
        <div class="hero-glow pointer-events-none absolute inset-0 -z-10" aria-hidden="true"></div>
        <div class="mx-auto w-[min(100%-2rem,70rem)] pt-12 pb-16 sm:pt-20 lg:pt-28 lg:pb-28">
        <a
          class="announce group inline-flex items-center gap-2 rounded-full border border-border bg-background/70 py-1 pr-3 pl-1 text-sm text-muted-foreground no-underline shadow-sm backdrop-blur hover:text-foreground"
          routerLink="/docs/analog-configuration"
          moveWhileHover="lift"
        >
          <volt-badge variant="solid" class="gap-1.5 rounded-full">
            <span class="relative flex size-1.5" aria-hidden="true">
              <span class="absolute inline-flex size-full rounded-full bg-primary-foreground" [moveLoop]="{ scale: [1, 2.4], opacity: [0.8, 0] }" moveDuration="1400ms"></span>
              <span class="relative inline-flex size-1.5 rounded-full bg-primary-foreground"></span>
            </span>
            New
          </volt-badge>
          Works with Analog 3
          <lmn-arrow-right class="transition-transform group-hover:translate-x-0.5" [size]="14" />
        </a>
          <h1 id="hero-title" class="mt-6 max-w-5xl text-[clamp(2.5rem,7vw,5.25rem)] leading-[1.02] font-bold tracking-tight text-balance hero-title">
            Your documentation, inside your Angular app.
          </h1>
          <p class="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Doqs adds Markdown documentation to the Angular and Analog application you already have. Pages are prerendered and searchable, and your real components work
            between the paragraphs. Your layout, routes and theme stay yours.
          </p>
          <p class="mt-8 flex flex-wrap gap-3">
            <a voltButton size="lg" class="cta-primary rounded-full px-7" routerLink="/docs/getting-started" moveWhileHover="lift" moveWhileTap="press">
              Get started <lmn-arrow-right [size]="16" />
            </a>
            <a voltButton size="lg" variant="outline" class="rounded-full px-7" routerLink="/docs" moveWhileHover="lift" moveWhileTap="press">Read the docs</a>
          </p>
          <p class="mt-6 mb-0 text-sm text-muted-foreground">
            Requires Analog 2.9 or 3 and Angular 21 or 22.
            <a class="text-primary underline underline-offset-4" routerLink="/docs/getting-started" fragment="not-using-analog-yet">Not using Analog yet?</a>
          </p>
        </div>
      </section>

      <section class="demo-band border-y border-border/70 py-16 sm:py-24" aria-labelledby="demo-title">
        <div class="mx-auto w-[min(100%-2rem,70rem)]">
          <app-section-heading eyebrow="Live" heading="This is a Doqs page, not a picture" headingId="demo-title">
            Change the controls: the component below is real, and so is the code it gives you.
          </app-section-heading>
          <div class="mt-10 grid items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
            <div class="min-w-0">
              <app-code-block file="enter-animations.md" [code]="playgroundSource" />
              <p class="mt-4 mb-5 text-sm text-muted-foreground">One line of Markdown places a component that your application registered.</p>
              <app-search-button />
            </div>
            <app-live-demo class="block min-w-0" />
          </div>
        </div>
      </section>

      <section id="getting-started" class="mx-auto w-[min(100%-2rem,70rem)] pt-16 sm:pt-24" aria-labelledby="start-title">
        <div class="grid items-start gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div class="min-w-0">
            <app-section-heading eyebrow="Quick start" heading="Four commands to your first page" headingId="start-title">
              <code class="font-mono text-[0.9em]">doq init</code> creates the files and prints the few lines to paste into your configuration.
              <code class="font-mono text-[0.9em]">doq doctor</code> tells you what is missing.
            </app-section-heading>
            <a class="feature-link mt-6" routerLink="/docs/analog-configuration">See the complete files <lmn-arrow-right [size]="14" /></a>
          </div>
          <app-terminal [steps]="steps" />
        </div>
      </section>

      <section class="mx-auto w-[min(100%-2rem,70rem)] py-16 sm:py-24" aria-labelledby="differentiators-title">
        <app-section-heading eyebrow="What Doqs adds" heading="Documentation that is made of your app, not wrapped around it" headingId="differentiators-title">
          Three things a separate documentation site cannot do, because Doqs runs inside the application it documents.
        </app-section-heading>

        <div class="mt-12 grid gap-5 lg:grid-cols-2">
          <article class="min-w-0 lg:col-span-2" moveInView="fade-up" [moveInViewOnce]="true" moveDuration="550ms">
            <volt-card class="feature-card h-full p-4 sm:p-8">
              <div class="grid items-center gap-8 lg:grid-cols-2 [&>*]:min-w-0">
                <div>
                  <lmn-puzzle-piece class="self-start" [size]="24" tone="primary" background="soft" backgroundTone="primary" [padding]="10" radius="0.75rem" />
                  <h3 class="mt-4 text-2xl">Angular components inside Markdown</h3>
                  <p class="mt-3 text-muted-foreground">
                    Register a standalone component once and place it between paragraphs with one line. It renders on the server and hydrates in the browser.
                    Register it as a playground and readers can change its inputs, watch its outputs and copy usage code.
                    Doqs is not MDX: a directive only names a component your application registered.
                  </p>
                  <a class="feature-link mt-4" routerLink="/examples">See it working <lmn-arrow-right [size]="14" /></a>
                </div>
                <app-code-block file="docs/guides/example.md" [code]="demoDirective" />
              </div>
            </volt-card>
          </article>

          <article class="min-w-0" moveInView="fade-up" [moveInViewOnce]="true" moveDuration="550ms">
            <volt-card class="feature-card flex h-full flex-col p-4 sm:p-8">
              <lmn-code-bracket class="self-start" [size]="24" tone="info" background="soft" backgroundTone="info" [padding]="10" radius="0.75rem" />
              <h3 class="mt-4 text-2xl">API reference generated from your source</h3>
              <p class="mt-3 text-muted-foreground">
                doq-api reads your library’s public TypeScript API, with signal inputs, outputs, models and JSDoc, and writes ordinary Markdown pages that share the sidebar, search and theme.
                A check command fails CI when they are stale.
              </p>
              <app-code-block class="mt-auto pt-5" file="terminal" [code]="apiCommand" />
              <a class="feature-link mt-4" routerLink="/docs/guides/api-reference">Angular API reference <lmn-arrow-right [size]="14" /></a>
            </volt-card>
          </article>

          <article class="min-w-0" moveInView="fade-up" [moveInViewOnce]="true" moveDuration="550ms" moveDelay="100ms">
            <volt-card class="feature-card flex h-full flex-col p-4 sm:p-8">
              <lmn-document-check class="self-start" [size]="24" tone="success" background="soft" backgroundTone="success" [padding]="10" radius="0.75rem" />
              <h3 class="mt-4 text-2xl">Examples that cannot drift</h3>
              <p class="mt-3 text-muted-foreground">
                Pull a named region or line range straight from a file in your repository. The page is generated, committed and checked, so a code sample always matches the code it documents.
              </p>
              <app-code-block class="mt-auto pt-5" file="docs/guides/example.md" [code]="sourceDirective" />
              <a class="feature-link mt-4" routerLink="/docs/guides/content-authoring" fragment="source-backed-code">Source-backed code <lmn-arrow-right [size]="14" /></a>
            </volt-card>
          </article>
        </div>

        <ul class="mt-10 grid list-none gap-x-10 gap-y-3 p-0 md:grid-cols-2">
          @for (item of capabilities; track item[0]) {
            <li class="text-muted-foreground"><strong class="text-foreground">{{ item[0] }}:</strong> {{ item[1] }}</li>
          }
        </ul>
      </section>

      <section class="fit-band border-y border-border/70 py-16 sm:py-24" aria-labelledby="fit-title">
        <div class="mx-auto w-[min(100%-2rem,70rem)]">
          <app-section-heading eyebrow="Fit" heading="Is Doqs for you?" headingId="fit-title" />
          <div class="mt-8 grid gap-8 md:grid-cols-2">
            <div>
              <h3 class="text-xl">Yes, if</h3>
              <p class="mt-2 mb-0 text-muted-foreground">
                your product or library already runs on Angular and Analog, and you want the documentation to share its layout, routes and components.
              </p>
            </div>
            <div>
              <h3 class="text-xl">Probably not, if</h3>
              <p class="mt-2 mb-0 text-muted-foreground">you do not use Analog, you only need a component workshop, or you want a documentation site independent of Angular.</p>
            </div>
          </div>
          <a class="feature-link mt-6" routerLink="/docs/is-doqs-for-you">Compare with ngDoc, Storybook and Starlight <lmn-arrow-right [size]="14" /></a>
        </div>
      </section>

      <section class="mx-auto w-[min(100%-2rem,70rem)] py-16 sm:py-24" aria-labelledby="proof-title">
        <app-section-heading eyebrow="In use" heading="Built with Doqs, checked against real sites" headingId="proof-title" />
        <div class="mt-10 grid gap-5 md:grid-cols-2" moveStagger moveStaggerStep="100ms">
          <volt-card class="feature-card" moveInView="fade-up" [moveInViewOnce]="true">
            <volt-card-header class="gap-3">
              <lmn-book-open class="self-start" [size]="20" tone="primary" background="soft" backgroundTone="primary" [padding]="8" radius="0.6rem" />
              <volt-card-title><h3 class="text-xl">You are looking at it</h3></volt-card-title>
              <volt-card-description>
                The documentation of this site is a Doqs consumer: Markdown files, the Doqs sidebar, table of contents and Pagefind search, Angular demos and playgrounds,
                generated API pages, all prerendered and loaded as a lazy route.
              </volt-card-description>
            </volt-card-header>
            <volt-card-content>
              <a class="feature-link" routerLink="/docs">Open the documentation <lmn-arrow-right [size]="14" /></a>
            </volt-card-content>
          </volt-card>
          <volt-card class="feature-card" moveInView="fade-up" [moveInViewOnce]="true">
            <volt-card-header class="gap-3">
              <lmn-check-badge class="self-start" [size]="20" tone="success" background="soft" backgroundTone="success" [padding]="8" radius="0.6rem" />
              <volt-card-title><h3 class="text-xl">Verified on real documentation sites</h3></volt-card-title>
              <volt-card-description>
                The repository’s adoption checks migrate disposable copies of the Angular Movement and Volt UI documentation sites onto Doqs, keep their URLs,
                build them from the packed tarball and run them in a browser. Each capability is classified as replaced, host-owned or blocked.
              </volt-card-description>
            </volt-card-header>
            <volt-card-content>
              <a class="feature-link" [href]="links.parity" rel="noopener">Read the parity report <lmn-arrow-right [size]="14" /></a>
            </volt-card-content>
          </volt-card>
        </div>
      </section>

      <section class="mx-auto w-[min(100%-2rem,70rem)] pb-16 sm:pb-24" aria-labelledby="cta-title">
        <div class="cta-band relative isolate overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12 sm:py-20" moveInView="zoom-in" [moveInViewOnce]="true" moveDuration="600ms">
          <div class="cta-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true"></div>
          <h2 id="cta-title" class="mx-auto max-w-2xl text-[clamp(1.9rem,4.5vw,3rem)] leading-[1.08] font-bold text-balance" moveText="fade-up" moveTextSplit="words" moveTextStagger="45">
            Put your documentation where your components already are.
          </h2>
          <p class="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">Install one package, keep your app. Markdown in, prerendered pages out.</p>
          <p class="mt-8 mb-0 flex flex-wrap justify-center gap-3">
            <a voltButton size="lg" class="cta-primary rounded-full px-7" routerLink="/docs/getting-started" moveWhileHover="lift" moveWhileTap="press">Get started <lmn-arrow-right [size]="16" /></a>
            <a voltButton size="lg" variant="outline" class="rounded-full px-7" [href]="links.github" rel="noopener" moveWhileHover="lift" moveWhileTap="press">
              <lmn-github [size]="16" /> View on GitHub
            </a>
          </p>
        </div>
      </section>
    </main>
  `,
})
export default class HomePage {
  protected readonly links = siteLinks;
  protected readonly capabilities = capabilities;
  protected readonly steps = steps;
  protected readonly playgroundSource = playgroundSource;
  protected readonly demoDirective = demoDirective;
  protected readonly sourceDirective = sourceDirective;
  protected readonly apiCommand = apiCommand;
}
