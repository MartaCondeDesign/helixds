/**
 * pnpm a11y:flows [--url http://localhost:6006] [--only <story-id,…>]
 *
 * Sends every form in Storybook with the keyboard only and checks what a keyboard or screen-reader user
 * gets (scripts/a11y-flows-lib.ts): every control reachable by Tab, focus to the first error when it fails,
 * every error linked to its field, focus kept while it runs and when it's done. Stories: every Pages/ story
 * and any story whose name says "form", that renders a <form> (stories with a play test are tests already:
 * they're run by the test-runner, not here). Exit 1 on any issue; advisories are printed, never fail.
 * Results: apps/storybook/.test-results/a11y-flows.json. Rules: .ai/maps/patterns/form-validation.md.
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { checkFormFlow, type FlowResult } from './a11y-flows-lib.ts';

const args = process.argv.slice(2);
const opt = (n: string) => { const i = args.indexOf(n); return i === -1 ? undefined : args[i + 1]; };
const url = (opt('--url') ?? 'http://localhost:6006').replace(/\/$/, '');
const only = opt('--only')?.split(',').filter(Boolean);
const root = path.resolve(import.meta.dirname, '..');
const outFile = path.join(root, 'apps/storybook/.test-results/a11y-flows.json');

async function main() {
  type Entry = { id: string; title: string; name: string; type: string; tags?: string[] };
  let index: Record<string, Entry>;
  try { index = (await (await fetch(`${url}/index.json`)).json()).entries; } catch {
    console.error(`❌ Storybook isn't reachable at ${url}. Start it (pnpm sb), or pass --url.`);
    process.exit(1);
  }
  const stories = Object.values(index).filter(e => e.type === 'story'
    && (only ? only.includes(e.id) : (e.title.startsWith('Pages/') || /form/i.test(e.name)) && !e.tags?.includes('play-fn')));

  const browser = await chromium.launch();
  const results: (FlowResult & { id: string; title: string; name: string })[] = [];
  for (const s of stories) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${url}/iframe.html?viewMode=story&id=${s.id}`);
    await page.waitForSelector('#storybook-root > *', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    if (await page.locator('form').count()) results.push({ id: s.id, title: s.title, name: s.name, ...(await checkFormFlow(page)) });
    await page.close();
  }
  await browser.close();

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));

  let failed = 0;
  for (const r of results) {
    const ok = !r.issues.length;
    failed += ok ? 0 : 1;
    console.log(`${ok ? '✅' : '❌'} ${r.title} › ${r.name}  (${r.tabStops} Tab stops to submit, ${r.announcements} announcement${r.announcements === 1 ? '' : 's'} on submit)`);
    for (const i of r.issues) console.log(`   ✗ ${i.check}: ${i.detail}`);
    for (const a of r.advisories) console.log(`   ⚠ ${a}`);
  }
  console.log(`\n${results.length} form${results.length === 1 ? '' : 's'} sent with the keyboard, ${failed} with issues.`);
  process.exit(failed ? 1 : 0);
}
main();
