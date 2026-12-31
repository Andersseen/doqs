import { isPlatformBrowser, NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, PLATFORM_ID, signal, type Type } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The working playground of the landing. Doqs is downloaded when the reader scrolls near it; until then, and without
 * JavaScript, a link leads to the same playground in the documentation. `import()` and not `@defer`, which would add its
 * runtime to the first load of the landing and starts its viewport trigger while prerendering.
 */
@Component({
  selector: 'app-live-demo',
  imports: [NgComponentOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'live-demo' },
  template: `
    @if (playground(); as component) {
      <ng-container *ngComponentOutlet="component" />
    } @else {
      <p class="live-placeholder">
        <a class="text-primary underline underline-offset-4" routerLink="/docs/guides/interactive-playgrounds">
          {{ failed() ? 'The playground could not be loaded. Open it in the documentation' : 'Open this playground in the documentation' }}
        </a>
      </p>
    }
  `,
})
export class LiveDemo {
  protected readonly playground = signal<Type<unknown> | undefined>(undefined);
  protected readonly failed = signal(false);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      import('../live-doqs').then(
        ({ LivePlayground }) => this.playground.set(LivePlayground),
        () => this.failed.set(true),
      );
    });
    observer.observe(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}
