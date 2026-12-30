import type { WritableSignal } from '@angular/core';

/**
 * Which heading the table of contents marks as current: the one being read, or the one the reader followed by its link while
 * it stays on screen. Browser only; the component calls it once the document is rendered.
 */
export class DoqHeadingTracker {
  private observer?: IntersectionObserver;
  private resizeHandler?: () => void;
  /** The heading the reader explicitly followed by fragment; stays lit while it is still on screen. */
  private pinned?: string;
  /** True while the scroll that brought the pinned heading into view is still running (CSS `scroll-behavior: smooth`). */
  private settling = false;
  private settleCleanup?: () => void;

  constructor(private readonly document: Document, private readonly active: WritableSignal<string>) {}

  /** Forgets the previous document. */
  reset(): void {
    this.active.set('');
    this.pinned = undefined;
    this.endSettling();
  }

  /** Follows the headings of a rendered document while the reader scrolls. */
  observe(root: HTMLElement, headings: readonly HTMLElement[]): void {
    this.disconnect();
    if (!('IntersectionObserver' in globalThis) || !headings.length) return;
    const start = () => {
      this.observer?.disconnect();
      const viewportHeight = this.document.defaultView?.innerHeight ?? 0;
      this.observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible?.target instanceof HTMLElement) {
          if (this.pinned && (this.settling || this.pinnedStillVisible())) return;
          this.pinned = undefined;
          this.active.set(visible.target.id);
          this.revealLink(root, visible.target.id);
        }
      }, { rootMargin: `0px 0px -${Math.round(viewportHeight * 0.7)}px 0px` });
      headings.forEach(heading => this.observer!.observe(heading));
    };
    start();
    this.resizeHandler = start;
    this.document.defaultView?.addEventListener('resize', start, { passive: true });
  }

  /**
   * Following a fragment (TOC link, search result, deep link) must highlight that heading at once, and
   * keep it highlighted while it is still on screen: the last section of a short page can never be
   * scrolled to the top, so without the pin the reader would land on a section the TOC does not name.
   */
  pin(root: HTMLElement, id: string): void {
    this.active.set(id);
    this.pinned = id;
    this.beginSettling();
    this.revealLink(root, id);
  }

  /** Stops following the document; the marked heading stays. */
  disconnect(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.resizeHandler) this.document.defaultView?.removeEventListener('resize', this.resizeHandler);
    this.resizeHandler = undefined;
  }

  /**
   * With smooth scrolling the followed heading is still off screen while the page travels towards it, and the
   * scroll-spy would read that as "the pinned heading left" and release the pin. The pin is therefore held until the
   * scroll ends (`scrollend`, with a timer for engines that do not send it), and only then is its visibility checked.
   */
  private beginSettling(): void {
    this.endSettling();
    const view = this.document.defaultView;
    if (!view) return;
    this.settling = true;
    const done = () => this.endSettling();
    const timer = setTimeout(done, 1500);
    view.addEventListener('scrollend', done, { once: true });
    this.settleCleanup = () => { clearTimeout(timer); view.removeEventListener('scrollend', done); };
  }

  /** Releases the timer and the listener of a scroll that is still running. */
  endSettling(): void {
    this.settling = false;
    this.settleCleanup?.();
    this.settleCleanup = undefined;
  }

  /** True while the heading the reader followed is still on screen, so the scroll-spy must not override it. */
  private pinnedStillVisible(): boolean {
    if (!this.pinned) return false;
    const node = this.document.getElementById(this.pinned);
    if (!node) return false;
    const box = node.getBoundingClientRect();
    const viewport = this.document.defaultView?.innerHeight ?? 0;
    return box.top < viewport && box.bottom > 0;
  }

  /** Keep the active link inside the rail's own scrollport, without moving the article or stealing focus. */
  private revealLink(root: HTMLElement, id: string): void {
    const toc = root.querySelector<HTMLElement>('.doq-toc');
    if (!toc) return;
    // Matched by decoded hash rather than by a CSS selector: an id can contain characters a selector
    // would need escaping for, and `CSS.escape` is not present in every environment (jsdom lacks it).
    const link = Array.from(toc.querySelectorAll<HTMLAnchorElement>('a')).find(anchor => {
      const raw = anchor.hash.slice(1);
      try {
        return decodeURIComponent(raw) === id;
      } catch {
        return raw === id;
      }
    });
    if (!link || toc.scrollHeight <= toc.clientHeight + 1) return;
    const top = link.offsetTop - toc.clientHeight / 2 + link.clientHeight / 2;
    toc.scrollTo?.({ top: Math.max(0, top), behavior: 'auto' });
  }
}
