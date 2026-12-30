// Files read while a build runs. The access is looked up at run time, so the same module loads in a browser and finds none.
interface NodeFs { readdirSync(path: string, options?: { recursive?: boolean }): string[]; readFileSync(path: string, encoding: 'utf8'): string }
interface NodeProcess { cwd?: () => string; getBuiltinModule?: (id: string) => unknown }

const nodeProcess = (): NodeProcess | undefined => (globalThis as { process?: NodeProcess }).process;
export const nodeFs = (): NodeFs | undefined => nodeProcess()?.getBuiltinModule?.('node:fs') as NodeFs | undefined;

/** Markdown files below `src/content/<directory>` in the working directory; undefined when the folder cannot be read. */
export function listDoqMarkdown(directory: string): readonly string[] | undefined {
  try {
    return nodeFs()?.readdirSync(`${nodeProcess()?.cwd?.() ?? '.'}/src/content/${directory}`, { recursive: true }).filter(name => name.endsWith('.md'));
  } catch { return undefined; }
}
