// Node-only (imported by vite.config.ts): the 1200 × 630 card a link to a page shows in chats and social networks.
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { socialImage } from '../site-config';

export interface SocialCard {
  readonly title: string;
  readonly description: string;
  /** Short line above the title. */
  readonly section: string;
  /** Printed address, without the protocol. */
  readonly address: string;
}

// The renderer reads TrueType only, so the font of the headings is kept here in that format. Licence: public/fonts/newsreader-OFL.txt.
const font = {
  loadSystemFonts: false,
  defaultFontFamily: 'Newsreader',
  fontFiles: [400, 700].map((weight) => join(import.meta.dirname, `newsreader-latin-${weight}.ttf`)),
};
const margin = 80;
const lineWidth = socialImage.width - 2 * margin;

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const text = (value: string, x: number, y: number, size: number, attributes: string) =>
  `<text x="${x}" y="${y}" font-family="Newsreader" font-size="${size}" ${attributes}>${escape(value)}</text>`;
const svg = (content: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${socialImage.width}" height="${socialImage.height}">${content}</svg>`;

const width = (value: string, size: number, attributes: string): number =>
  new Resvg(svg(text(value, 0, 200, size, attributes)), { font }).getBBox()?.width ?? 0;

/** Lines of `value` that fit the card; what does not fit in `max` lines ends in an ellipsis. */
export function wrap(value: string, size: number, attributes: string, max: number): { lines: string[]; complete: boolean } {
  const lines: string[] = [];
  let line = '';
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (!line || width(next, size, attributes) <= lineWidth) {
      line = next;
      continue;
    }
    if (lines.length === max - 1) return { lines: [...lines, `${line.replace(/[\s.,:;]+$/, '')}…`], complete: false };
    lines.push(line);
    line = word;
  }
  return { lines: [...lines, line], complete: true };
}

const titleStyle = 'font-weight="700" letter-spacing="-2" fill="#2a120b"';
const textStyle = 'font-weight="400" fill="#6b4a40"';

export function renderSocialImage(card: SocialCard): Buffer {
  // The largest size at which the title takes two lines; a very long one takes three at the smallest.
  const size = [104, 88, 74].find((candidate) => wrap(card.title, candidate, titleStyle, 2).complete && width(card.title.split(/\s+/).sort((a, b) => b.length - a.length)[0]!, candidate, titleStyle) <= lineWidth) ?? 62;
  const title = wrap(card.title, size, titleStyle, 3).lines;
  const description = card.description ? wrap(card.description, 34, textStyle, 2).lines : [];
  const step = Math.round(size * 1.04);
  const descriptionTop = 500 - (description.length - 1) * 44;
  const titleTop = descriptionTop - 66 - (title.length - 1) * step;
  const content = [
    `<rect width="${socialImage.width}" height="${socialImage.height}" fill="#fdf8f4"/><rect width="${socialImage.width}" height="12" fill="#c2370f"/>`,
    text('doqs', margin, 112, 54, titleStyle),
    `<circle cx="${margin + width('doqs', 54, titleStyle) + 14}" cy="105" r="7" fill="#c2370f"/>`,
    text(card.section, socialImage.width - margin, 110, 30, 'font-weight="400" fill="#a02c0b" text-anchor="end"'),
    ...title.map((line, index) => text(line, margin, titleTop + index * step, size, titleStyle)),
    ...description.map((line, index) => text(line, margin, descriptionTop + index * 44, 34, textStyle)),
    text(card.address, margin, 580, 28, 'font-weight="400" fill="#a02c0b"'),
  ];
  return new Resvg(svg(content.join('')), { font }).render().asPng();
}
