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

export function fileMap(): Record<string, () => Promise<string>> {
  // Typed as Analog 2 declares it; Analog 3 resolves the same map to modules.
  return Object.fromEntries(
    contentState.docs.map((doc) => {
      const front = Object.entries(doc.attributes ?? {})
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
        .join('\n');
      // Analog re-keys its loader map by the frontmatter slug, so mirror that.
      return [`/src/content/${doc.directory ?? 'docs'}/${doc.attributes?.['slug'] ?? doc.source}.md`, async () =>
        (contentState.analog3 ? { default: doc.body ?? '', metadata: doc.attributes ?? {} } : `---\n${front}\n---\n${doc.body ?? ''}`) as string];
    }),
  );
}

