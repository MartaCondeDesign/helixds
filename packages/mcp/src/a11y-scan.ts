/**
 * axe-core on a rendered page, locally: no account, no API key, nothing sent anywhere. The same open-source
 * engine as Deque's axe MCP Server free plan (docs/tools/axe-mcp/README.md), run in a local Chromium by
 * Playwright. Used by the MCP tool helix_check_accessibility (an app's screen, any URL) and by
 * `pnpm a11y:pages` (Storybook's Pages and documentation stories).
 *
 * Playwright is an optional peer of @helixds/mcp: an app that never checks a page doesn't install a browser.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Page-level best practices: they make sense on a whole page, not on a component shown alone. */
export const PAGE_RULES = ['region', 'landmark-one-main', 'landmark-unique', 'page-has-heading-one', 'heading-order', 'bypass'];

export type Theme = 'light' | 'dark';
export type Violation = { rule: string; impact: string | null; help: string; helpUrl: string; wcag: string[]; nodes: number; targets: string[] };
export type ScanOptions = { pageRules?: boolean; themes?: Theme[]; ignoreDisabledContrast?: boolean };

const require = createRequire(import.meta.url);
let axeSource: string | undefined;
const axe = () => (axeSource ??= fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));

/** Minimal shape of a Playwright Page, so this file doesn't need Playwright's types. */
type PageLike = { evaluate: (fn: any, arg?: any) => Promise<any>; addScriptTag: (o: { content: string }) => Promise<unknown>; waitForTimeout: (ms: number) => Promise<void> };

const DISABLED = '[disabled], [data-disabled], [aria-disabled="true"]';

// Runs in the page. A string, not a function: a bundler or tsx would add helpers (__name) the page doesn't have.
const IN_PAGE = `async ({ tags, rules, ignoreDisabled, disabledSel }) => {
  const run = async (runOnly) => (await window.axe.run(document, { runOnly, resultTypes: ['violations'] })).violations;
  const all = [...await run({ type: 'tag', values: tags }), ...(rules.length ? await run({ type: 'rule', values: rules }) : [])];
  return all.map(v => {
    // WCAG 1.4.3 exempts text that is part of an inactive (disabled) component (Helix ADR-006).
    const nodes = v.id === 'color-contrast' && ignoreDisabled
      ? v.nodes.filter(n => !document.querySelector(n.target.join(' '))?.closest(disabledSel)) : v.nodes;
    return { rule: v.id, impact: v.impact ?? null, help: v.help, helpUrl: v.helpUrl, wcag: v.tags.filter(t => /^wcag\\d/.test(t)), nodes: nodes.length, targets: nodes.slice(0, 5).map(n => n.target.join(' ')) };
  }).filter(v => v.nodes > 0);
}`;

/** axe on the page as it is now. themes: set data-theme on <html> before each run (Helix's light/dark). */
export async function scanPage(page: PageLike, opts: ScanOptions = {}): Promise<Record<Theme | 'page', Violation[]>> {
  await page.addScriptTag({ content: axe() });
  const out: Record<string, Violation[]> = {};
  for (const theme of opts.themes ?? [undefined as unknown as Theme]) {
    if (theme) {
      await page.evaluate(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)})`);
      await page.waitForTimeout(350); // theme transitions settle before contrast is measured
    }
    const arg = { tags: WCAG_TAGS, rules: opts.pageRules ? PAGE_RULES : [], ignoreDisabled: opts.ignoreDisabledContrast ?? true, disabledSel: DISABLED };
    const found: Violation[] = await page.evaluate(`(${IN_PAGE})(${JSON.stringify(arg)})`);
    out[theme ?? 'page'] = found;
  }
  return out as Record<Theme | 'page', Violation[]>;
}

const INSTALL = 'Install a browser for it once, in the app: npm i -D playwright && npx playwright install chromium (or have Google Chrome installed). No account or API key is needed.';

/** Opens url in a local Chromium (Playwright's, or an installed Google Chrome) and scans it. */
export async function scanUrl(url: string, opts: ScanOptions & { waitFor?: string; width?: number } = {}) {
  let chromium: any;
  try { ({ chromium } = await import('playwright')); } catch { throw new Error(`Playwright isn't installed. ${INSTALL}`); }
  let browser: any;
  try { browser = await chromium.launch(); } catch {
    try { browser = await chromium.launch({ channel: 'chrome' }); } catch { throw new Error(`No browser to open the page. ${INSTALL}`); }
  }
  try {
    const page = await browser.newPage({ viewport: { width: opts.width ?? 1280, height: 900 } });
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    if (opts.waitFor) await page.waitForSelector(opts.waitFor, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    return await scanPage(page, opts);
  } finally { await browser.close(); }
}
