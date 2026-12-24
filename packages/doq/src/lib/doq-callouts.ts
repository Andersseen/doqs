import type { DoqCalloutType, DoqDocumentSegment } from './doq-rich-content';

const CALLOUT_TITLE = /(<div class="doq-callout" data-callout="(note|tip|important|warning|caution)" role="note"><p class="doq-callout-title" data-pagefind-ignore>)[^<]*/g;
const escapeText = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Replaces the English callout titles `parseDoqDocument` writes with the application's own messages. */
export function localizeCallouts(segments: readonly DoqDocumentSegment[], title: (type: DoqCalloutType) => string): DoqDocumentSegment[] {
  const localize = (html: string) => html.replace(CALLOUT_TITLE, (_, open: string, type: DoqCalloutType) => open + escapeText(title(type)));
  return segments.map(segment => {
    if (segment.kind === 'html') return { ...segment, html: localize(segment.html) };
    if (segment.kind === 'tabs') return { ...segment, tabs: segment.tabs.map(tab => ({ ...tab, html: localize(tab.html) })) };
    return segment;
  });
}
