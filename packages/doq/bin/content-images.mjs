// Node-only Vite plugin, exported by @doqs/analog/vite. Uses Node built-ins only.
import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';

const CONTENT_FILE_MARKER = 'analog-content-file=true';
const IMAGE = /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;
/** `<img … src="…">` inside the string literal Analog's Markdown module exports, where the quotes of the HTML are escaped. */
const IMAGE_SOURCE = /(<img\b(?:(?!>).)*?\ssrc=(\\"|'))((?:(?!\\"|'|>).)+)(?=\2)/gi;

/**
 * Makes images stored next to a Markdown file work: `![Diagram](./diagram.png)`.
 *
 * Analog renders Markdown to an HTML string, which Vite does not search for files, so a relative image pointed below the
 * page's URL and answered 404. This plugin copies the image to the build's assets under a name with its content hash and
 * writes that URL into the HTML. A missing image, or one outside the project, is reported and left as written.
 */
export function doqContentImages() {
  let config;
  return {
    name: 'doq-content-images',
    configResolved(resolved) {
      config = resolved;
    },
    async transform(code, id, options) {
      if (!id.includes(CONTENT_FILE_MARKER) || !code.includes('<img')) return null;
      const page = id.split('?')[0];
      const root = await realpath(config.root);
      const urls = new Map();
      for (const [, , , source] of code.matchAll(IMAGE_SOURCE)) {
        if (urls.has(source) || /^(?:[a-z][a-z0-9+.-]*:|\/|#|\?)/i.test(source)) continue;
        const name = source.replace(/[?#].*$/, '').replace(/&amp;/g, '&');
        const file = resolve(dirname(page), decode(name));
        const report = reason => this.warn(`Doq: image "${name}" in ${posix(relative(config.root, page))} ${reason}.`);
        if (!IMAGE.test(file)) continue;
        const real = await realpath(file).catch(() => undefined);
        if (!real) {
          report('does not exist');
          continue;
        }
        const inside = relative(root, real);
        if (inside.startsWith('..') || isAbsolute(inside)) {
          report('is outside the project, so it is not published');
          continue;
        }
        if (config.command === 'serve') {
          urls.set(source, `${config.base}${encodeURI(posix(inside))}`);
          continue;
        }
        const content = await readFile(real);
        const extension = extname(real);
        const fileName = `${config.build.assetsDir}/${basename(real, extension)}-${createHash('sha256').update(content).digest('hex').slice(0, 8)}${extension}`;
        // The server build renders the same URL; only the browser build writes the file.
        if (!options?.ssr) this.emitFile({ type: 'asset', fileName, source: content });
        this.addWatchFile?.(real);
        urls.set(source, `${config.base}${encodeURI(fileName)}`);
      }
      if (!urls.size) return null;
      return { code: code.replace(IMAGE_SOURCE, (match, open, _quote, source) => (urls.has(source) ? open + urls.get(source) : match)), map: null };
    },
  };
}

const posix = path => path.split(sep).join('/');
function decode(path) {
  try { return decodeURIComponent(path); } catch { return path; }
}
