import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LmnArrowRightIcon } from 'lumen-icons/arrow-right';

const paths = [
  { title: 'Add docs to your app', text: 'Keep your layout and routes, and serve Markdown pages at /docs.', link: '/docs/getting-started' },
  { title: 'Create a documentation site', text: 'Make the documentation the whole application, mounted at the root.', link: '/docs/guides/docs-first-applications' },
  { title: 'Document a library', text: 'Live components, playgrounds and API pages generated from your source.', link: '/docs/guides/existing-component-library-site' },
] as const;

/** The three ways into the documentation, above the full list on the index. */
@Component({
  selector: 'app-docs-paths',
  imports: [RouterLink, LmnArrowRightIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Where to start">
      <ul class="m-0 mt-8 grid list-none gap-4 p-0 md:grid-cols-3">
        @for (path of paths; track path.link) {
          <li class="flex">
            <a class="docs-path flex w-full flex-col gap-2 rounded-xl border p-5 no-underline" [routerLink]="path.link">
              <strong class="flex items-center justify-between gap-3 font-serif text-xl leading-tight">{{ path.title }} <lmn-arrow-right [size]="16" /></strong>
              <span class="text-sm leading-relaxed text-muted-foreground">{{ path.text }}</span>
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class DocsPaths {
  protected readonly paths = paths;
}
