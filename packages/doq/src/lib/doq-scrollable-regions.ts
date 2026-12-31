import type { DoqMessageKey } from '@doqs/analog/config';

type Translate = (key: DoqMessageKey) => string;

/**
 * Parts of a rendered document that scroll on their own when they do not fit: the table of contents, wide tables and wide
 * code. Each becomes a tab stop with a name only while it overflows, so a short one adds no pointless stop.
 */
export class DoqScrollableRegions {
  private codeObserver?: ResizeObserver;
  private resizeHandler?: () => void;

  constructor(private readonly document: Document, private readonly translate: Translate) {}

  /** Checks the regions now and whenever their size can change, replacing the previous document's. */
  observe(root: HTMLElement, markdown: HTMLElement, codeNames: ReadonlyMap<Element, string>): void {
    this.disconnect();
    const sync = () => {
      this.syncTables(markdown);
      this.syncToc(root);
    };
    sync();
    this.resizeHandler = sync;
    this.document.defaultView?.addEventListener('resize', sync, { passive: true });
    this.observeCode(markdown, codeNames);
  }

  disconnect(): void {
    this.codeObserver?.disconnect();
    this.codeObserver = undefined;
    if (this.resizeHandler) this.document.defaultView?.removeEventListener('resize', this.resizeHandler);
    this.resizeHandler = undefined;
  }

  /** A table of contents taller than the viewport scrolls inside its own sticky rail; scrolling it never moves the article. */
  private syncToc(root: HTMLElement): void {
    const toc = root.querySelector<HTMLElement>('.doq-toc');
    if (!toc) return;
    if (toc.scrollHeight > toc.clientHeight + 1) {
      if (toc.hasAttribute('tabindex')) return;
      toc.setAttribute('tabindex', '0');
      toc.dataset['doqScrollable'] = 'true';
    } else if (toc.dataset['doqScrollable']) {
      toc.removeAttribute('tabindex');
      toc.removeAttribute('data-doq-scrollable');
    }
  }

  /** A table wider than the column scrolls on its own (CSS), so it must be reachable by keyboard and have a name. */
  private syncTables(markdown: HTMLElement): void {
    for (const table of Array.from(markdown.querySelectorAll<HTMLElement>('.doq-markdown table'))) {
      if (table.scrollWidth > table.clientWidth) {
        if (table.hasAttribute('tabindex')) continue;
        let heading = table.previousElementSibling;
        while (heading && !/^H[1-6]$/.test(heading.tagName)) heading = heading.previousElementSibling;
        table.setAttribute('tabindex', '0');
        table.dataset['doqScrollable'] = 'true';
        if (!table.hasAttribute('aria-label')) {
          const name = heading?.textContent?.trim();
          table.setAttribute('aria-label', name ? `${name} table` : this.translate('table.scrollableLabel'));
        }
      } else if (table.dataset['doqScrollable']) {
        table.removeAttribute('tabindex');
        table.removeAttribute('data-doq-scrollable');
      }
    }
  }

  /**
   * A code block wider than the column scrolls sideways, so it must be reachable by keyboard and have a name. Blocks in an
   * inactive tab have no width yet; choosing the tab changes their size, which is what the observer reports.
   */
  private observeCode(markdown: HTMLElement, names: ReadonlyMap<Element, string>): void {
    const sync = (pre: HTMLElement) => {
      if (pre.scrollWidth > pre.clientWidth && pre.clientWidth > 0) {
        if (pre.hasAttribute('tabindex')) return;
        const name = names.get(pre);
        pre.setAttribute('tabindex', '0');
        pre.setAttribute('role', 'group');
        pre.setAttribute('aria-label', name ? `${this.translate('code.blockLabel')}: ${name}` : this.translate('code.blockLabel'));
        pre.dataset['doqScrollable'] = 'true';
      } else if (pre.dataset['doqScrollable']) {
        for (const attribute of ['tabindex', 'role', 'aria-label', 'data-doq-scrollable']) pre.removeAttribute(attribute);
      }
    };
    const blocks = Array.from(markdown.querySelectorAll<HTMLElement>('.doq-markdown pre'));
    blocks.forEach(sync);
    if (!('ResizeObserver' in globalThis)) return;
    this.codeObserver = new ResizeObserver(entries => entries.forEach(entry => sync(entry.target as HTMLElement)));
    for (const pre of blocks) this.codeObserver.observe(pre);
  }
}
