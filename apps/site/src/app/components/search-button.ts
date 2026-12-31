import { ChangeDetectionStrategy, Component, type ComponentRef, inject, signal, ViewContainerRef } from '@angular/core';
import { VoltNativeButton } from '@voltui/components';
import { LmnMagnifyingGlassIcon } from 'lumen-icons/magnifying-glass';
import type { LiveSearch } from '../live-doqs';

/** Opens the search of the documentation. The dialog is downloaded on the first press. */
@Component({
  selector: 'app-search-button',
  imports: [VoltNativeButton, LmnMagnifyingGlassIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button voltButton variant="outline" type="button" class="rounded-full px-5" aria-haspopup="dialog" (click)="open()">
      <lmn-magnifying-glass [size]="16" /> Try the search
    </button>
    <span role="status" class="ml-3 text-sm text-muted-foreground">{{ message() }}</span>
  `,
})
export class SearchButton {
  private readonly container = inject(ViewContainerRef);
  protected readonly message = signal('');
  private search?: ComponentRef<LiveSearch>;

  protected async open(): Promise<void> {
    try {
      if (!this.search) {
        const { LiveSearch } = await import('../live-doqs');
        this.search ??= this.container.createComponent(LiveSearch);
        this.search.changeDetectorRef.detectChanges();
      }
      this.message.set('');
      this.search.instance.open();
    } catch {
      this.message.set('The search could not be loaded. Try again.');
    }
  }
}
