/**
 * What the free axe MCP Server's `analyze` would find in Helix's Storybook, without a Deque account:
 * the same open-source engine (axe-core) with every rule on (WCAG + best practices), on EVERY story
 * (Components, Layout, Pages, Patterns, Foundation, Metrics), light theme. Each violation says whether
 * Helix's own check (`pnpm a11y:axe`, WCAG 2.2 AA tags, Components/ and Layout/ only) would see it.
 *
 *   pnpm --filter @helixds/storybook build
 *   (cd apps/storybook/dist && python3 -m http.server 6011) &
 *   node docs/tools/axe-mcp/scan.cjs http://localhost:6011 /tmp/axe-all-rules.json [Title/Prefix]
 *
 * One-off research script (docs/tools/axe-mcp/README.md), not part of verify:stable.
 */
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '../../..');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [path.join(root, 'packages/proof')] }), 'utf8');
const base = process.argv[2]; const out = process.argv[3];
const HELIX = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
(async () => {
  const idx = JSON.parse(fs.readFileSync(path.join(root, 'apps/storybook/dist/index.json'),'utf8')).entries;
  const only = process.argv[4];
  const stories = Object.values(idx).filter(e => e.type === 'story' && (!only || e.title.startsWith(only)));
  const browser = await chromium.launch(); const page = await browser.newPage();
  const res = [];
  for (const s of stories) {
    try {
      await page.goto(`${base}/iframe.html?id=${s.id}&viewMode=story`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForSelector('#storybook-root > *', { timeout: 10000 }).catch(()=>{});
      await page.waitForTimeout(500);
      await page.addScriptTag({ content: AXE });
      const r = await page.evaluate(async (HELIX) => {
        const all = await axe.run(document, { resultTypes: ['violations'] });
        return all.violations.map(v => ({ id: v.id, impact: v.impact, tags: v.tags, help: v.help, nodes: v.nodes.length, inHelix: v.tags.some(t => HELIX.includes(t)), sample: v.nodes.slice(0,2).map(n => n.target.join(' ')) }));
      }, HELIX);
      res.push({ id: s.id, title: s.title, name: s.name, violations: r });
    } catch (e) { res.push({ id: s.id, title: s.title, name: s.name, error: String(e).slice(0,200) }); }
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 1)); await browser.close();
})();
