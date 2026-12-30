import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { DOQ_CONFIG, DoqI18n, DoqPlaygroundComponent, DoqSearchComponent } from '@doqs/analog';
import { doqConfig } from './doq.config';

/**
 * The parts of Doqs that the landing runs for real. This file imports the library, so the landing must only reach it through
 * `@defer` or `import()`: it loads none of it before the reader gets there.
 */
const doqs = [{ provide: DOQ_CONFIG, useValue: doqConfig }, DoqI18n];

/** The playground of the "Interactive playgrounds" guide, with the same registration. */
@Component({
  selector: 'app-live-playground',
  imports: [DoqPlaygroundComponent],
  providers: doqs,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // `doq-shell` carries the Doqs tokens (borders, surfaces) outside a documentation page.
  host: { class: 'doq-shell live-doqs' },
  template: `<doq-playground uid="landing-playground" playgroundId="movement-enter" [definition]="definition" />`,
})
export class LivePlayground {
  protected readonly definition = doqConfig.playgrounds!['movement-enter'];
}

/** The search dialog of the documentation, without its own button: the landing's button opens it. */
@Component({
  selector: 'app-live-search',
  imports: [DoqSearchComponent],
  providers: doqs,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'doq-shell live-doqs live-search' },
  template: `<doq-search />`,
})
export class LiveSearch {
  private readonly search = viewChild.required(DoqSearchComponent);

  open(): void {
    this.search().show();
  }
}
