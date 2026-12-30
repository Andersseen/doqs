interface BuildProcess { cwd(): string; getBuiltinModule?: (id: 'node:fs') => { readdirSync(path: string, options: { recursive: true }): string[] } }

/**
 * Markdown files below `src/content/<directory>` in the working directory; undefined when the folder cannot be read. Node is
 * looked up at run time, so the module also loads in a browser, where there is nothing to read.
 */
export function listDoqMarkdown(directory: string): readonly string[] | undefined {
  try {
    const node = (globalThis as { process?: BuildProcess }).process;
    return node?.getBuiltinModule?.('node:fs').readdirSync(`${node.cwd()}/src/content/${directory}`, { recursive: true }).filter(name => name.endsWith('.md'));
  } catch { return undefined; }
}
