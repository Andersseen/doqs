---
title: Is Doqs for you?
description: When Doqs fits, when it does not, and how it differs from ngDoc, Storybook and Starlight.
group: Start here
order: 3
---

Doqs is a library for one situation: documentation that lives inside an Angular application built with Analog. Outside that situation another tool will serve you better, and this page says which.

## When it fits

- Your product, library or design system already has a website made with Angular and [Analog](https://analogjs.org).
- You want the documentation to share the header, routes, theme and components of that website, in one build.
- You write in Markdown and want your real components between the paragraphs.
- You want static pages with search, and no server or hosted service.

## When it does not

- **You do not use Analog and do not want to.** Doqs relies on its Markdown content, router and prerendering. Look at ngDoc.
- **You only need a place to develop and test components.** That is what Storybook does.
- **You want a documentation site that is independent of Angular.** Starlight gives you a complete one.
- **Several people edit without touching the repository.** Doqs has no editor and no content server: pages are files in your project.

## How it compares

What each project says about itself in its official documentation, reviewed on 30 December 2026.

| Aspect | Doqs | ngDoc | Storybook | Starlight |
| --- | --- | --- | --- | --- |
| What it is | Library for an Analog application | Documentation generator for Angular projects | Workshop for components in isolation | Documentation theme for Astro |
| Where the pages live | Inside your application | Inside your application | In its own site | In an Astro site |
| Needs | Analog 2.9 or 3, Angular 21 or 22 | Angular 22, with Angular CLI or Nx | Angular 18 to 22 | Astro |
| Pages are written in | Markdown | Markdown with Nunjucks templates | Stories and MDX | Markdown, MDX or Markdoc |
| Angular API reference | Generated from TypeScript | Generated from TypeScript | Descriptions and controls per component | Not offered on the pages reviewed |
| Search | Static, with Pagefind | Offline, indexed at build time | Not compared | Static, with Pagefind |

### ngDoc

The closest alternative. [ngDoc](https://ng-doc.com/) also generates pages into the Angular application you have, with live demos, playgrounds, an [API reference](https://ng-doc.com/docs/document-your-api/generate-api-pages), offline search and [prerendering](https://ng-doc.com/docs/build-and-deploy/production-builds-and-prerendering). It works with Angular CLI and Nx, and its [installation page](https://ng-doc.com/docs/get-started/installation) asks for Angular 22.

Choose ngDoc if your application uses the Angular CLI or Nx without Analog. Choose Doqs if you use Analog, or need Angular 21: it adds no builder of its own, only routes and content for the Vite build you already have.

### Storybook

[Storybook for Angular](https://storybook.js.org/docs/get-started/frameworks/angular) is for developing and testing components in isolation. It can also hold [pages of documentation in MDX](https://storybook.js.org/docs/writing-docs/mdx), in its own interface.

They solve different problems and work well together: Storybook for every state of a component, Doqs for the guides your users read.

### Starlight

[Starlight](https://starlight.astro.build/) builds a complete documentation website with Astro: navigation, [search](https://starlight.astro.build/guides/site-search/), translations and dark mode are included. Its [components page](https://starlight.astro.build/components/using-components/) lists React, Preact, Svelte, Vue, Solid and Alpine. Angular components are possible through Analog's [Astro integration](https://analogjs.org/docs/packages/astro-angular/overview), which renders them as islands.

Choose Starlight if the documentation is a site of its own and does not have to share an Angular application. Choose Doqs if it does.

## Still unsure?

Try it: `doq init` never overwrites a file, and [Getting started](/docs/getting-started) lists every line it asks you to add. If Doqs does not fit, remove those lines and the Markdown stays yours.
