/**
 * A name for every code block of a rendered document: its title, else its tab, else the heading above it (the page title
 * before the first one). Blocks that would share a name are numbered, so no two copy buttons sound the same.
 */
export function codeBlockNames(content: Element, pageTitle: string): ReadonlyMap<Element, string> {
  const names = new Map<Element, string>();
  const used = new Map<string, number>();
  let heading = pageTitle.trim();
  for (const node of Array.from(content.querySelectorAll('.doq-markdown :is(h1,h2,h3,h4,h5,h6), .doq-markdown pre'))) {
    if (node.tagName !== 'PRE') {
      heading = node.textContent?.trim() || heading;
      continue;
    }
    const tab = node.closest('[role="tabpanel"]')?.getAttribute('aria-labelledby');
    const base =
      node.closest('figure')?.querySelector('figcaption')?.textContent?.trim() ||
      (tab ? content.ownerDocument.getElementById(tab)?.textContent?.trim() : '') ||
      heading;
    if (!base) continue;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    names.set(node, count > 1 ? `${base} (${count})` : base);
  }
  return names;
}
