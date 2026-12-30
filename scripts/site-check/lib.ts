/** Pure HTTP expectations of the official website (see ../site-check.ts). Node built-ins only. */

export interface SiteExpectations {
  base: string;
  preview: boolean;
  origin: string | undefined;
  /** Prerendered routes of the artifact, when it is available. */
  routes?: readonly string[];
  fetch?: (url: string) => Promise<Response>;
}

const decode = (text: string) =>
  text.replace(
    /&(amp|lt|gt|quot|#39|#x27|apos);/g,
    (_, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[name] ?? "'",
  );

/** Attribute maps of every `<meta>` or `<link>` tag in the head. */
function tags(head: string, tag: 'meta' | 'link'): Record<string, string>[] {
  return [...head.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'g'))].map((match) =>
    Object.fromEntries([...match[1]!.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)].map((a) => [a[1]!, decode(a[2]!)])),
  );
}

export interface HeadFacts {
  titles: string[];
  meta: Map<string, string[]>;
  canonicals: string[];
}

export function headFacts(html: string): HeadFacts {
  const head = /<head\b[^>]*>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? '';
  const meta = new Map<string, string[]>();
  for (const attributes of tags(head, 'meta')) {
    const key = attributes['property'] ?? attributes['name'];
    if (key) meta.set(key, [...(meta.get(key) ?? []), attributes['content'] ?? '']);
  }
  return {
    titles: [...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/g)].map((match) => decode(match[1]!)),
    meta,
    canonicals: tags(head, 'link')
      .filter((link) => link['rel'] === 'canonical')
      .map((link) => link['href'] ?? ''),
  };
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** The `<loc>` values of a sitemap, or undefined when the body is not the plain urlset the build writes. */
export function sitemapLocations(xml: string): string[] | undefined {
  const body =
    /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">([\s\S]*)<\/urlset>\s*$/.exec(
      xml,
    )?.[1];
  if (body === undefined) return undefined;
  const locations: string[] = [];
  const rest = body.replace(/<url><loc>([^<]*)<\/loc><\/url>/g, (_, loc: string) => (locations.push(decode(loc)), ''));
  return rest.trim() ? undefined : locations;
}

export const absolute = (origin: string, path: string) => new URL(path, `${origin}/`).href;

/** Problems with one page's head. `route` is slash-less ("/" for the home page). */
export function pageProblems(route: string, html: string, preview: boolean, origin: string | undefined): string[] {
  const problems: string[] = [];
  const { titles, meta, canonicals } = headFacts(html);
  const one = (key: string): string | undefined => {
    const values = meta.get(key) ?? [];
    if (values.length !== 1 || !values[0])
      problems.push(`${route}: expected exactly one non-empty ${key}, found ${values.length}`);
    return values[0];
  };
  if (titles.length !== 1) problems.push(`${route}: expected exactly one <title>, found ${titles.length}`);
  const description = one('description');
  for (const [key, expected] of [
    ['og:title', titles[0]],
    ['og:description', description],
    ['twitter:title', titles[0]],
    ['twitter:description', description],
  ] as const) {
    const value = one(key);
    if (value !== undefined && value !== expected)
      problems.push(`${route}: ${key} is "${value}", the page says "${expected}"`);
  }
  one('twitter:card');
  const robots = meta.get('robots') ?? [];
  if (preview) {
    if (!robots.includes('noindex')) problems.push(`${route}: a preview page must be noindex`);
    if (canonicals.length || meta.has('og:url')) problems.push(`${route}: a preview page must claim no canonical URL`);
  } else {
    const url = absolute(origin!, route);
    if (robots.length) problems.push(`${route}: a production page must not carry robots "${robots.join(', ')}"`);
    if (canonicals.length !== 1 || canonicals[0] !== url)
      problems.push(`${route}: canonical must be exactly ${url}, found ${JSON.stringify(canonicals)}`);
    const ogUrl = one('og:url');
    if (ogUrl !== undefined && ogUrl !== url) problems.push(`${route}: og:url is ${ogUrl}`);
    for (const key of ['og:image', 'twitter:image']) {
      const image = one(key);
      if (image !== undefined && !image.startsWith(`${origin}/`))
        problems.push(`${route}: ${key} is not on ${origin}: ${image}`);
    }
    const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (match) => match[1]!,
    );
    if (data.length !== 1 || !data[0]!.includes(JSON.stringify(url)) || !isJson(data[0]!))
      problems.push(`${route}: expected one block of structured data about ${url}, found ${data.length}`);
  }
  return problems;
}

export async function checkSite(site: SiteExpectations): Promise<{ problems: string[]; pages: number }> {
  const problems: string[] = [];
  const request =
    site.fetch ?? ((url: string) => fetch(url, { redirect: 'manual', headers: { 'cache-control': 'no-cache' } }));
  const get = async (path: string) => {
    const response = await request(`${site.base}${path}`);
    return { status: response.status, type: response.headers.get('content-type') ?? '', body: await response.text() };
  };

  const robots = await get('/robots.txt');
  if (robots.status !== 200 || !robots.type.startsWith('text/plain'))
    problems.push(`/robots.txt: ${robots.status} ${robots.type}`);
  const sitemapLine = /^Sitemap: (.+)$/m.exec(robots.body)?.[1];
  const sitemap = await get('/sitemap.xml');
  let routes = [...(site.routes ?? ['/', '/examples', '/docs', '/docs/getting-started'])];
  if (site.preview) {
    if (sitemap.status !== 404)
      problems.push(`/sitemap.xml: a preview must not publish a sitemap (status ${sitemap.status})`);
    if (sitemapLine) problems.push('/robots.txt: a preview must not name a sitemap');
  } else {
    if (sitemapLine !== absolute(site.origin!, '/sitemap.xml'))
      problems.push(`/robots.txt: Sitemap line is ${sitemapLine ?? 'missing'}`);
    if (sitemap.status !== 200 || !/^(application|text)\/xml\b/.test(sitemap.type))
      problems.push(`/sitemap.xml: ${sitemap.status} ${sitemap.type}`);
    const locations = sitemapLocations(sitemap.body);
    if (!locations?.length) problems.push('/sitemap.xml: not a sitemap urlset');
    else {
      if (new Set(locations).size !== locations.length) problems.push('/sitemap.xml: duplicate locations');
      const foreign = locations.filter((loc) => !loc.startsWith(`${site.origin}/`));
      if (foreign.length)
        problems.push(`/sitemap.xml: locations outside ${site.origin}: ${foreign.slice(0, 3).join(', ')}`);
      const listed = locations.filter((loc) => !foreign.includes(loc)).map((loc) => new URL(loc).pathname);
      if (site.routes) {
        for (const route of site.routes)
          if (!listed.includes(route)) problems.push(`/sitemap.xml: prerendered route ${route} is missing`);
        for (const route of listed)
          if (!site.routes.includes(route)) problems.push(`/sitemap.xml: ${route} has no prerendered page`);
      }
      routes = [...new Set([...routes, ...listed])];
    }
  }

  const llms = await get('/llms.txt');
  if (site.preview) {
    if (llms.status !== 404) problems.push(`/llms.txt: a preview must not publish it (status ${llms.status})`);
  } else {
    if (llms.status !== 200 || !llms.type.startsWith('text/plain'))
      problems.push(`/llms.txt: ${llms.status} ${llms.type}`);
    for (const route of routes.filter((route) => route.startsWith('/docs/')))
      if (!llms.body.includes(`(${absolute(site.origin!, route)})`)) problems.push(`/llms.txt: ${route} is missing`);
  }

  const titles = new Map<string, string>();
  const images = new Set<string>();
  for (const route of routes) {
    const page = await get(route);
    if (page.status !== 200 || !page.type.startsWith('text/html')) {
      problems.push(`${route}: expected 200 text/html, got ${page.status} ${page.type}`);
      continue;
    }
    if (!/<h1\b/.test(page.body)) problems.push(`${route}: no <h1> in the served HTML`);
    problems.push(...pageProblems(route, page.body, site.preview, site.origin));
    const { titles: found, meta } = headFacts(page.body);
    const image = meta.get('og:image')?.[0];
    if (image && site.origin && image.startsWith(`${site.origin}/`)) {
      if (images.has(image)) problems.push(`${route}: shares its social image with another page: ${image}`);
      images.add(image);
    }
    const title = found[0];
    if (title) {
      const other = titles.get(title);
      if (other) problems.push(`${route}: same title as ${other} ("${title}")`);
      titles.set(title, route);
    }
  }
  for (const image of images) {
    const { status, type } = await get(new URL(image).pathname);
    if (status !== 200 || type !== 'image/png')
      problems.push(`${image}: expected 200 image/png, got ${status} ${type}`);
  }
  const guide = await get('/docs/getting-started');
  if (!headFacts(guide.body).titles[0]?.startsWith('Getting started'))
    problems.push('/docs/getting-started: does not serve the Getting started document');

  for (const path of [
    '/doqs-missing-page-49374',
    '/docs/doqs-missing-page-49374',
    '/docs/guides/doqs-missing',
    '/assets/doqs-missing.js',
  ]) {
    const page = await get(path);
    if (page.status !== 404) problems.push(`${path}: expected 404, got ${page.status}`);
    else if (!page.type.startsWith('text/html') || !headFacts(page.body).titles[0]?.startsWith('Page not found'))
      problems.push(`${path}: the 404 response is not the not-found page (${page.type})`);
    else if (headFacts(page.body).canonicals.length) problems.push(`${path}: the 404 page claims a canonical URL`);
  }
  return { problems, pages: routes.length };
}
