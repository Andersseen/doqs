import type { DoqDocument } from '@doqs/analog/config';

export interface DoqIndexGroup {
  readonly label: string;
  readonly collapsed: boolean;
  readonly documents: readonly DoqDocument[];
}

export function groupDoqDocuments(documents: readonly DoqDocument[], collapsedGroups: readonly string[]): readonly DoqIndexGroup[] {
  const groups = new Map<string, DoqDocument[]>();
  for (const document of documents) groups.set(document.group, [...(groups.get(document.group) ?? []), document]);
  return [...groups].map(([label, members]) => ({ label, documents: members, collapsed: members.length > 1 && collapsedGroups.includes(label) }));
}
