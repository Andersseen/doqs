interface NodeFs {
  readdirSync(path: string, options: { recursive: true }): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
}
interface NodeRequire { (id: string): unknown; resolve(id: string): string }
interface NodeModule { createRequire(path: string): NodeRequire }
interface BuildProcess { cwd(): string; getBuiltinModule?: (id: string) => unknown }
type FrontMatter = (text: string) => { attributes: unknown };

/** Node is looked up at run time, so the module also loads in a browser, where there is nothing to read. */
const buildProcess = (): BuildProcess | undefined => (globalThis as { process?: BuildProcess }).process;
const nodeFs = (): NodeFs | undefined => buildProcess()?.getBuiltinModule?.('node:fs') as NodeFs | undefined;

/** Markdown files below `src/content/<directory>` in the working directory; undefined when the folder cannot be read. */
export function listDoqMarkdown(directory: string): readonly string[] | undefined {
  try {
    return nodeFs()?.readdirSync(`${buildProcess()!.cwd()}/src/content/${directory}`, { recursive: true }).filter(name => name.endsWith('.md'));
  } catch { return undefined; }
}

/** The application's own `front-matter`, which Analog reads these files with; its strictness is the one that counts. */
function frontMatter(): FrontMatter | undefined {
  try {
    const node = buildProcess();
    const { createRequire } = node?.getBuiltinModule?.('node:module') as NodeModule;
    const fromApp = createRequire(`${node!.cwd()}/package.json`);
    const sources = [() => fromApp, ...['@analogjs/platform', '@analogjs/content'].map(name => () => createRequire(fromApp.resolve(`${name}/package.json`)))];
    for (const source of sources) {
      try { return source()('front-matter') as FrontMatter; } catch { /* Installed below the next package. */ }
    }
  } catch { /* Not in Node. */ }
  return undefined;
}

const VALUE_LINE = /^([A-Za-z_][\w-]*)([ \t]*:[ \t]+)(\S.*?)[ \t]*$/;
const quoted = (value: string): string => (value.includes('"') || value.includes('\\') ? `'${value.replace(/'/g, "''")}'` : `"${value}"`);

/**
 * What is wrong with the frontmatter of `text`, with the line of the file and the quotes it needs when they are the cure;
 * undefined when `parse` accepts it. `doq doctor` has the same rules in `bin/cli/frontmatter.mjs`; a test compares both.
 */
export function frontmatterProblem(text: string, parse: FrontMatter): { line: number; message: string } | undefined {
  try { parse(text); return undefined; } catch (error) {
    const { mark, reason } = error as { mark?: { line?: number }; reason?: string };
    const lines = text.split(/\r?\n/);
    const first = lines.findIndex((line, index) => index > 0 && line.trim() !== '');
    const reported = first + (mark?.line ?? 0);
    // YAML can report the line after the one that is wrong.
    for (const index of [reported, reported - 1]) {
      const match = VALUE_LINE.exec(lines[index] ?? '');
      if (!match || /^['"]/.test(match[3]!)) continue;
      const fixed = `${match[1]}${match[2]}${quoted(match[3]!)}`;
      try { parse(lines.map((line, at) => (at === index ? fixed : line)).join('\n')); } catch { continue; }
      return { line: index + 1, message: `"${lines[index]!.trim()}" needs quotes, because YAML gives a meaning to some of its characters. Write: ${fixed}` };
    }
    return { line: reported + 1, message: reason ?? 'it is not valid YAML' };
  }
}

/** Text keys whose unquoted value YAML changes: `title: 1.10` is the number 1.1. */
export function changedFrontmatterValues(text: string, attributes: unknown): { line: number; key: string; written: string; read: string }[] {
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line.startsWith('---'));
  return lines.slice(0, Math.max(end, 0)).flatMap((line, index) => {
    const match = /^(title|description|group|slug)[ \t]*:[ \t]+(\S.*?)(?:[ \t]+#.*)?[ \t]*$/.exec(line);
    const value = match && (attributes as Record<string, unknown> | null)?.[match[1]!];
    if (!match || value === null || value === undefined || typeof value === 'string' || (typeof value === 'object' && !(value instanceof Date))) return [];
    const read = value instanceof Date ? value.toISOString().replace('T00:00:00.000Z', '') : String(value);
    return read === match[2] ? [] : [{ line: index + 1, key: match[1]!, written: match[2]!, read }];
  });
}

const warned = new Set<string>();

/**
 * Reads the frontmatter of a content folder before Analog does: its error names neither the file nor the cure. Skipped when
 * the files or Analog's reader are not found from the working directory.
 */
export function assertReadableFrontmatter(directory: string): void {
  const files = listDoqMarkdown(directory);
  const parse = files?.length ? frontMatter() : undefined;
  if (!files || !parse) return;
  const problems: string[] = [];
  for (const file of files) {
    const name = `src/content/${directory}/${file.replace(/\\/g, '/')}`;
    const text = nodeFs()!.readFileSync(`${buildProcess()!.cwd()}/${name}`, 'utf8');
    const problem = frontmatterProblem(text, parse);
    if (problem) { problems.push(`${name}:${problem.line}: ${problem.message}`); continue; }
    for (const { line, key, written, read } of changedFrontmatterValues(text, parse(text).attributes)) {
      const warning = `Doq: ${name}:${line}: YAML reads "${key}: ${written}" as ${read}. Write ${key}: "${written}" to keep it as it is.`;
      if (!warned.has(warning)) console.warn(warning);
      warned.add(warning);
    }
  }
  if (problems.length) throw new Error(`Doq: the frontmatter of ${problems.length === 1 ? 'a page' : `${problems.length} pages`} cannot be read.\n${problems.map(problem => `  ${problem}`).join('\n')}`);
}
