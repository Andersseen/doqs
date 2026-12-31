import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, afterEveryRender, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { canonicalUrl, pageMeta, socialImage, socialImagePath } from '../lib/site-config';
import { scriptJson, structuredData } from '../lib/structured-data';

declare const __DOQ_SITE_ORIGIN__: string;
declare const __DOQ_SITE_PREVIEW__: boolean;

/**
 * Head tags that depend on the page. Ownership:
 * - title and description: this service for the site's own pages (`/`, `/examples`), Doqs for documentation pages;
 * - the social copies of both (`og:*`, `twitter:*`) and the structured data: `syncSocial()`, from whatever the head currently says, so they can
 *   never lag behind either owner. It runs after every render in the browser and just before serialization on the server;
 * - canonical, og:url and the social image: written per navigation, removed for a documentation URL with no document.
 * Preview builds have no origin, so they claim no absolute URL, and carry a `noindex` from the build.
 */
@Injectable({ providedIn: 'root' })
export class SeoLinks {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly origin = typeof __DOQ_SITE_ORIGIN__ === 'string' ? __DOQ_SITE_ORIGIN__ : '';
  private readonly preview = typeof __DOQ_SITE_PREVIEW__ === 'boolean' && __DOQ_SITE_PREVIEW__;

  constructor() {
    const router = inject(Router);
    const subscription = router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) this.update(event.urlAfterRedirects, isMissingDocument(router.routerState.snapshot.root));
    });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    afterEveryRender(() => this.syncSocial());
  }

  syncSocial(): void {
    const title = this.title.getTitle();
    const description = this.meta.getTag('name="description"')?.content ?? '';
    if (!title) return;
    this.property('og:title', title);
    this.property('og:description', description);
    this.name('twitter:title', title);
    this.name('twitter:description', description);
    if (!this.origin) return;
    this.property('og:image:alt', title);
    this.structured(title, description);
  }

  /** Schema.org data for a page that has a canonical URL. */
  private structured(title: string, description: string): void {
    const { head } = this.document;
    const canonical = head.querySelector('link[rel="canonical"]')?.getAttribute('href');
    let script = head.querySelector('script[type="application/ld+json"]');
    if (!canonical) {
      script?.remove();
      return;
    }
    const path = new URL(canonical).pathname;
    const json = scriptJson(structuredData(this.origin, path, title, description, canonicalUrl(this.origin, socialImagePath(path))));
    if (!script) {
      script = this.document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      head.appendChild(script);
    }
    if (script.textContent !== json) script.textContent = json;
  }

  private update(url: string, missing: boolean): void {
    const path = (url.split(/[?#]/)[0] || '/').replace(/(.)\/$/, '$1');
    const page = pageMeta[path];
    if (page) {
      this.title.setTitle(page.title);
      this.name('description', page.description);
    }
    // A preview build keeps the noindex it was built with.
    if (!this.preview) {
      if (missing) this.name('robots', 'noindex');
      else this.meta.removeTag('name="robots"');
    }
    if (!this.origin) return;
    if (missing) {
      this.document.head.querySelector('link[rel="canonical"]')?.remove();
      this.meta.removeTag('property="og:url"');
    } else {
      const href = canonicalUrl(this.origin, path);
      this.link('canonical', href);
      this.property('og:url', href);
    }
    const image = canonicalUrl(this.origin, socialImagePath(missing ? '/' : path));
    this.property('og:image', image);
    this.property('og:image:width', String(socialImage.width));
    this.property('og:image:height', String(socialImage.height));
    this.name('twitter:card', 'summary_large_image');
    this.name('twitter:image', image);
  }

  private link(rel: string, href: string): void {
    const head = this.document.head;
    let element = head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!element) {
      element = this.document.createElement('link');
      element.setAttribute('rel', rel);
      head.appendChild(element);
    }
    element.setAttribute('href', href);
  }

  private name(name: string, content: string): void {
    this.meta.updateTag({ name, content }, `name="${name}"`);
  }

  private property(name: string, content: string): void {
    this.meta.updateTag({ property: name, content }, `property="${name}"`);
  }
}

/** Doqs resolves `null` for a documentation URL that has no document (the base-path index has no resolver at all). */
function isMissingDocument(route: ActivatedRouteSnapshot | null): boolean {
  for (; route; route = route.firstChild) if (route.data['doqResolvedDocument'] === null) return true;
  return false;
}
