export interface IndexDoqSearchOptions {
  /** Prerendered static output, for example "dist/analog/public". */
  siteDir: string;
  /** Bundle directory name inside `siteDir`. Default "pagefind". */
  outputDir?: string;
  /** Base for resolving `siteDir` and the `pagefind` package. Default `process.cwd()`. */
  cwd?: string;
  /**
   * Replace a Pagefind bundle that has no `.doq-search.json` manifest (written by 0.15 or earlier). Only applies when every
   * file in it follows Pagefind's own layout; unknown files are never deleted. Default false.
   */
  migrateLegacy?: boolean;
}
export interface IndexDoqSearchResult {
  pageCount: number;
  outputPath: string;
}
export function indexDoqSearch(options: IndexDoqSearchOptions): Promise<IndexDoqSearchResult>;
