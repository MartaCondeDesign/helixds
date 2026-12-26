/**
 * pnpm figma:images <Name> — the parts code draws on a <canvas> (Chart), as pictures for Figma (owner 2026-12-26).
 *
 * A canvas has no layers to measure, so for every Figma variant the spec's `images.combos` lists, this renders the
 * story with that variant's args (through Storybook's own args channel: arrays and objects don't fit in a URL) and
 * saves the part as a PNG: .ai/figma-images/<Name>/<variant name>.png, plus index.json (variant name → file).
 * figma:build draws that part as an image fill; after the build, upload each picture onto its layer:
 *
 *   pnpm figma:images <Name> --batches <build result.json>   the layers to fill, 60 at a time (upload_assets' limit):
 *                                                            pass each batch's nodeIds to the Figma MCP upload_assets
 *   pnpm figma:images <Name> --post <batch> <urls.json>      POST that batch's pictures to the URLs it returned
 *
 * Needs Storybook running (STORYBOOK_URL, default http://localhost:6006). Pictures are drawn in light mode: a picture
 * has no variables, so it doesn't follow dark mode in Figma.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { SPECS } from './expected-styles';

const root = path.resolve(__dirname, '../..');
const [name, flag, ...rest] = process.argv.slice(2);
const spec = name ? SPECS[name] : undefined;
if (!name || !spec?.images) { console.error(`Usage: pnpm figma:images <Name> — a component whose spec has images (${Object.keys(SPECS).filter(k => SPECS[k]!.images).join(', ')})`); process.exit(1); }
const dir = path.join(root, '.ai/figma-images', name);
const order = Object.keys(spec.axes).concat('state');
// the Figma names in the order Figma has its axes (figma-props.json), else the spec's
const figmaOrder: string[] | undefined = (() => {
  const f = path.join(root, '.ai/figma-props.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).components?.[name]?.properties?.filter((p: any) => p.type === 'VARIANT').map((p: any) => p.name) : undefined;
})();
const nameOf = (props: Record<string, string>) => (figmaOrder ?? order).filter(k => k in props).map(k => `${k}=${props[k]}`).join(', ');
const fileOf = (vname: string) => vname.replace(/, /g, '_').replace(/=/g, '-') + '.png';
const BATCH = 60;

async function main() {
if (flag === '--batches' || flag === '--post') {
  // the build's results (one per call), each with images: [{ variant, id }]
  const built = JSON.parse(fs.readFileSync(path.resolve(flag === '--batches' ? rest[0]! : rest[2] ?? path.join(dir, 'built.json')), 'utf8'));
  const images: { variant: string; id: string }[] = (Array.isArray(built) ? built : [built]).flatMap((r: any) => r.images ?? []);
  const batches = Array.from({ length: Math.ceil(images.length / BATCH) }, (_, i) => images.slice(i * BATCH, (i + 1) * BATCH));
  if (flag === '--batches') {
    fs.writeFileSync(path.join(dir, 'built.json'), JSON.stringify(images));
    batches.forEach((b, i) => console.log(JSON.stringify({ batch: i + 1, count: b.length, nodeIds: b.map(x => x.id) })));
    console.error(`${images.length} pictures in ${batches.length} upload_assets call(s); after each: pnpm figma:images ${name} --post <batch> <urls.json>`);
  } else {
    const b = batches[Number(rest[0]) - 1];
    if (!b) { console.error(`no batch ${rest[0]}`); process.exit(1); }
    const urls: string[] = (j => (Array.isArray(j) ? j : j.uploads ?? j.urls).map((u: any) => typeof u === 'string' ? u : u.uploadUrl ?? u.url))(JSON.parse(fs.readFileSync(path.resolve(rest[1]!), 'utf8')));
    if (urls.length !== b.length) { console.error(`${urls.length} URLs for ${b.length} pictures`); process.exit(1); }
    const res = await Promise.all(b.map(async (x, i) => {
      const file = path.join(dir, fileOf(x.variant));
      const r = await fetch(urls[i]!, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: fs.readFileSync(file) });
      return r.ok ? null : `${x.variant}: ${r.status}`;
    }));
    const failed = res.filter(Boolean);
    console.log(failed.length ? `❌ ${failed.length} failed:\n${failed.join('\n')}` : `✅ batch ${rest[0]}: ${b.length} pictures uploaded`);
    process.exit(failed.length ? 1 : 0);
  }
  return;
}

const url = process.env.STORYBOOK_URL ?? 'http://localhost:6006';
const combos = spec.images.combos();
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const index: Record<string, string> = {};
const t0 = Date.now();
// four pages at a time, each drawing its share of the variants
const pages = 4, share = (i: number) => combos.filter((_, j) => j % pages === i);
await Promise.all(Array.from({ length: pages }, async (_, i) => {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
  await page.goto(`${url}/iframe.html?id=${spec.story}&viewMode=story`);
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  const sel = `[data-helix-part="${spec.images!.part}"]`;
  await page.waitForSelector(sel);
  for (const c of share(i)) {
    await page.mouse.move(0, 0);
    await page.evaluate(({ id, args }) => (window as any).__STORYBOOK_PREVIEW__.channel.emit('updateStoryArgs', { storyId: id, updatedArgs: args }), { id: spec.story, args: c.args });
    await page.waitForFunction(({ sel, n }) => document.querySelectorAll(`${sel} ~ [data-helix-part$="-legend"] > *`).length === n || !document.querySelector(`${sel} ~ [data-helix-part$="-legend"]`), { sel, n: c.rows.names.length });
    await page.waitForTimeout(250); // the chart redraws on the next frame
    const el = (await page.$(sel))!;
    if (c.props.state === 'hover') { const b = (await el.boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250); }
    const vname = nameOf(c.props);
    await el.screenshot({ path: path.join(dir, fileOf(vname)) });
    index[vname] = fileOf(vname);
  }
  await page.close();
}));
await browser.close();
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1) + '\n');
console.log(`✅ .ai/figma-images/${name}/ — ${Object.keys(index).length} pictures of ${spec.images.part} in ${Math.round((Date.now() - t0) / 1000)} s`);
}
main().catch(e => { console.error(e); process.exit(1); });
