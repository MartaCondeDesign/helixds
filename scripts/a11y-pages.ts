/**
 * pnpm a11y:pages [--url http://localhost:6006] [--only <Title/Prefix>]
 *
 * axe-core on the Storybook stories `pnpm a11y` doesn't measure (it covers Components/ and Layout/):
 *   Pages/        WCAG 2.2 A/AA + page-level rules (landmarks, one h1, heading order), light and dark. Blocks.
 *   docs          Foundation/, Metrics/, Assets/, Patterns/, Getting Started/, Changelog/: WCAG 2.2 A/AA,
 *                 light and dark. Warns only: these are documentation pages, not something a product ships.
 * Local only (packages/mcp/src/a11y-scan.ts, the same engine as helix_check_accessibility): no account.
 * Exit 1 on any Pages/ violation. Results: apps/storybook/.test-results/a11y-pages.json.
 * Why: docs/tools/axe-mcp/README.md (the axe MCP Server trial, 2026-12-22).
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { scanPage, type Violation } from '../packages/mcp/src/a11y-scan.ts';

const args = process.argv.slice(2);
const opt = (n: string) => { const i = args.indexOf(n); return i === -1 ? undefined : args[i + 1]; };
const url = (opt('--url') ?? 'http://localhost:6006').replace(/\/$/, '');
const only = opt('--only');
const root = path.resolve(import.meta.dirname, '..');
const outFile = path.join(root, 'apps/storybook/.test-results/a11y-pages.json');

const PAGES = /^Pages\//;
const DOCS = /^(Foundation|Metrics|Assets|Patterns|Getting Started|Changelog)(\/|$)/;

async function main() {
  type Entry = { id: string; title: string; name: string; type: string };
  let index: Record<string, Entry>;
  try { index = (await (await fetch(`${url}/index.json`)).json()).entries; } catch {
    console.error(`❌ Storybook isn't reachable at ${url}. Start it (pnpm sb), or pass --url.`);
    process.exit(1);
  }
  const stories = Object.values(index).filter(e => e.type === 'story' && (PAGES.test(e.title) || DOCS.test(e.title))
    && (!only || e.title.startsWith(only)));

  const browser = await chromium.launch();
  const results: { id: string; title: string; name: string; blocking: boolean; violations: Record<string, Violation[]> }[] = [];
  for (const s of stories) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${url}/iframe.html?viewMode=story&id=${s.id}`);
    await page.waitForSelector('#storybook-root > *', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const blocking = PAGES.test(s.title);
    results.push({ id: s.id, title: s.title, name: s.name, blocking, violations: await scanPage(page, { pageRules: blocking, themes: ['light', 'dark'] }) });
    await page.close();
  }
  await browser.close();

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));

  let failed = 0, warned = 0;
  for (const r of results) {
    const found = Object.entries(r.violations).flatMap(([theme, vs]) => vs.map(v => ({ theme, ...v })));
    if (!found.length) { console.log(`✅ ${r.title} › ${r.name}`); continue; }
    if (r.blocking) failed++; else warned++;
    console.log(`${r.blocking ? '❌' : '⚠️ '} ${r.title} › ${r.name}`);
    for (const v of found) console.log(`   ${r.blocking ? '✗' : '⚠'} ${v.rule} (${v.theme}${v.wcag.length ? `, ${v.wcag.join(' ')}` : ''}): ${v.help}. ${v.targets.slice(0, 2).join(' · ')}`);
  }
  console.log(`\n${results.length} stories checked with axe: ${failed} Pages with violations (block), ${warned} documentation stories with warnings.`);
  process.exit(failed ? 1 : 0);
}
main();
