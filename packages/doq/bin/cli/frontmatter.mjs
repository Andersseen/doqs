// The rules `doqPrerenderRoutes()` applies to frontmatter at build time (config/src/lib/doq-build-files.ts), for `doq doctor`.
// Repeated here because the CLI must not load Angular, which the configuration entry imports; a unit test compares both.
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** The project's own `front-matter`, the reader Analog uses for these files; undefined when it is not installed. */
export function loadFrontMatter(root) {
  const fromApp = createRequire(join(root, 'package.json'));
  const sources = [() => fromApp, ...['@analogjs/platform', '@analogjs/content'].map(name => () => createRequire(fromApp.resolve(`${name}/package.json`)))];
  for (const source of sources) {
    try { return source()('front-matter'); } catch { /* Installed below the next package. */ }
  }
  return undefined;
}

const VALUE_LINE = /^([A-Za-z_][\w-]*)([ \t]*:[ \t]+)(\S.*?)[ \t]*$/;
const quoted = value => (value.includes('"') || value.includes('\\') ? `'${value.replace(/'/g, "''")}'` : `"${value}"`);

/** What is wrong with the frontmatter of `text`, its line in the file, and the quotes that cure it when they do. */
export function frontmatterProblem(text, parse) {
  try { parse(text); return undefined; } catch (error) {
    const lines = text.split(/\r?\n/);
    const first = lines.findIndex((line, index) => index > 0 && line.trim() !== '');
    const reported = first + (error.mark?.line ?? 0);
    // YAML can report the line after the one that is wrong.
    for (const index of [reported, reported - 1]) {
      const match = VALUE_LINE.exec(lines[index] ?? '');
      if (!match || /^['"]/.test(match[3])) continue;
      const fixed = `${match[1]}${match[2]}${quoted(match[3])}`;
      try { parse(lines.map((line, at) => (at === index ? fixed : line)).join('\n')); } catch { continue; }
      return { line: index + 1, message: `"${lines[index].trim()}" needs quotes, because YAML gives a meaning to some of its characters. Write: ${fixed}` };
    }
    return { line: reported + 1, message: error.reason ?? 'it is not valid YAML' };
  }
}

/** Text keys whose unquoted value YAML changes: `title: 1.10` is the number 1.1. */
export function changedFrontmatterValues(text, attributes) {
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line.startsWith('---'));
  return lines.slice(0, Math.max(end, 0)).flatMap((line, index) => {
    const match = /^(title|description|group|slug)[ \t]*:[ \t]+(\S.*?)(?:[ \t]+#.*)?[ \t]*$/.exec(line);
    const value = match && attributes?.[match[1]];
    if (!match || value === null || value === undefined || typeof value === 'string' || (typeof value === 'object' && !(value instanceof Date))) return [];
    const read = value instanceof Date ? value.toISOString().replace('T00:00:00.000Z', '') : String(value);
    return read === match[2] ? [] : [{ line: index + 1, key: match[1], written: match[2], read }];
  });
}
