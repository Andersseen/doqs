export interface FakeDoc {
  /** Path below src/content/docs, without extension, for example "guides/install". */
  source: string;
  /** Content directory below src/content; defaults to "docs". */
  directory?: string;
  attributes?: Record<string, unknown>;
  body?: string;
  toc?: { id: string; text: string; level: number }[];
}

/** Test-controlled stand-in for Analog's build-time content glob (the only mocked boundary). */
export const contentState: { docs: FakeDoc[]; analog3?: boolean } = { docs: [] };

export function fileList() {
  return contentState.docs.map((doc) => ({
    filename: `/project/src/content/${doc.directory ?? 'docs'}/${doc.source}.md`,
    attributes: doc.attributes ?? {},
    slug: String(doc.attributes?.['slug'] ?? doc.source),
  }));
}

/** Analog's own key: the percent-encoded slug replaces the file name, below the first content folder when it has a slash. */
function mapKey(doc: FakeDoc): string {
  const path = `/src/content/${doc.directory ?? 'docs'}/${doc.source}`.split('/');
  const slug = encodeURI(String(doc.attributes?.['slug'] || path.at(-1)));
  return `${path.slice(0, slug.includes('/') ? 4 : -1).join('/')}/${slug}.md`.replace(/\/{2,}/g, '/');
}

export function fileMap(): Record<string, () => Promise<string>> {
  // Typed as Analog 2 declares it; Analog 3 resolves the same map to modules.
  return Object.fromEntries(
    contentState.docs.map((doc) => {
      const front = Object.entries(doc.attributes ?? {})
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
        .join('\n');
      return [mapKey(doc), async () =>
        (contentState.analog3 ? { default: doc.body ?? '', metadata: doc.attributes ?? {} } : `---\n${front}\n---\n${doc.body ?? ''}`) as string];
    }),
  );
}

