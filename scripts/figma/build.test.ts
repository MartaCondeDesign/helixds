/**
 * `pnpm test:figma-build` — runs the script `pnpm figma:build` prints against a fake Figma (scripts/figma/fake-figma.ts),
 * for every component that has a blueprint in .ai/figma-blueprint/. No Figma file, no MCP: it catches the Plugin API
 * errors that cost agents the most time (unloaded fonts, FILL outside auto layout, a second combineAsVariants…) before
 * a real call does. It checks what the audit would check on the result: every color bound to Theme, every padding/gap
 * bound, the border in every variant, the focus ring, properties wired, the default variant first, one table, one card.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fakeFigma, runScript } from './fake-figma.ts';
import { plan } from './build.ts';

const root = path.resolve(import.meta.dirname, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'packages/tokens/src/tokens.json'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'packages/tokens/dist/helix.css'), 'utf8');

// the file's variables as tokens-to-figma creates them: Theme colors, Semantic and Primitives numbers
function fileVariables() {
  const out: { name: string; collection: string; value: unknown }[] = [];
  for (const m of css.slice(0, css.indexOf(':root[data-theme="dark"]')).matchAll(/--helix-color-([\w-]+):/g)) out.push({ name: m[1]!.replace(/-/g, '/'), collection: 'Theme', value: { r: 0.5, g: 0.5, b: 0.5 } });
  for (const group of ['spacing', 'size', 'radius', 'borderWidth']) for (const k of Object.keys(tokens.semantic[group] ?? {})) out.push({ name: `${group}/${k.replace(/-/g, '/')}`, collection: 'Semantic', value: 4 });
  for (const group of ['spacing', 'size', 'radius']) for (const k of Object.keys(tokens.primitive[group] ?? {})) out.push({ name: `${group}/${k}`, collection: 'Primitives', value: 4 });
  return out;
}
const textStyles = Object.keys(tokens.semantic.textStyle).map(k => { const p = k.split('-'); const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1); return [cap(p[0]!), ...p.slice(1, -1), cap(p.at(-1)!)].join(' / '); });
const blueprints = fs.existsSync(path.join(root, '.ai/figma-blueprint')) ? fs.readdirSync(path.join(root, '.ai/figma-blueprint')).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')) : [];

const script = (name: string) => execFileSync('pnpm', ['-s', 'figma:build', name], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

for (const name of blueprints) {
  test(`figma:build ${name} runs in one call and builds what the audit checks`, async () => {
    const p = plan(name);
    const icons = [...new Set(JSON.stringify(p.build.variants).match(/"name":"Icon[A-Za-z0-9]+"/g)?.map(s => s.slice(12, -1)) ?? [])];
    const figma = fakeFigma({ variables: fileVariables(), textStyles, icons });
    const result = await runScript(script(name), figma);
    assert.ok(!result.error, result.error);
    const set = await figma.getNodeByIdAsync(result.setId);
    assert.equal(set.type, 'COMPONENT_SET');
    assert.equal(set.children.length, p.build.variants.length);
    // the page sits at its alphabetical place, after Icons
    const names = figma.root.children.map((n: { name: string }) => n.name);
    assert.ok(names.indexOf(name) > names.indexOf('Icons'), `page order: ${names.join(', ')}`);
    // default variant first
    assert.equal(set.children[0].name, p.build.variants[0]!.name);
    // every visible fill / stroke bound, every non-zero padding / gap bound or reported
    const nodes = set.findAll(() => true);
    for (const n of [...set.children, ...nodes]) {
      for (const paint of [...(n.fills ?? []), ...(n.strokes ?? [])]) assert.ok(paint.boundVariables?.color, `${n.name}: unbound paint`);
      for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing']) if (n[k]) assert.ok(n.boundVariables[k] || result.todo.some((t: string) => t.includes(k)), `${n.name} ${k} = ${n[k]} unbound`);
    }
    // the focus ring on every focus variant
    for (const v of set.children.filter((c: { name: string }) => c.name.includes('state=focus'))) {
      const ring = p.build.ring === p.build.rootLayer ? v : v.findAll(() => true).find((n: { name: string }) => n.name === p.build.ring);
      assert.equal(ring?.effects.length, 2, `${v.name}: focus ring`);
    }
    // a color-mix: a state-layer behind the content, stretched to its frame, at layer opacity
    const mixes = p.build.variants.filter(v => JSON.stringify(v.tree).includes('"stateLayer"'));
    for (const v of mixes) {
      const comp = set.children.find((c: { name: string }) => c.name === v.name);
      const sl = comp.findAll((n: { name: string }) => n.name === 'state-layer')[0];
      assert.ok(sl, `${v.name}: no state-layer`);
      assert.equal(sl.parent.children[0], sl, `${v.name}: state-layer is not behind the content`);
      assert.ok(sl.opacity > 0 && sl.opacity < 1, `${v.name}: state-layer opacity ${sl.opacity}`);
      assert.deepEqual([sl.width, sl.constraints.horizontal], [sl.parent.width, 'STRETCH'], `${v.name}: state-layer not stretched`);
    }
    // properties: as many as planned, each wired somewhere
    for (const prop of result.props) assert.ok(prop.wired > 0 || result.todo.some((t: string) => t.includes(prop.name)), `${prop.type} ${prop.name} wired to nothing`);
    // the table and the card
    assert.ok(result.table?.table, 'Propstar table');
    assert.deepEqual(result.table.unplaced, [], 'every variant sits in the table');
    assert.ok(result.card?.[0]?.card, 'doc card');
    // a second run refuses: a rebuild would delete the instances other components hold
    const again = await runScript(script(name), figma);
    assert.match(again.error ?? '', /already has a component set/);
  });
}

test('the fake is strict where Figma is', async () => {
  const figma = fakeFigma({ variables: [], textStyles: [], icons: [] });
  await assert.rejects(runScript(`const t = figma.createText(); t.characters = 'x';`, figma), /unloaded font/);
  await assert.rejects(runScript(`const p = figma.createFrame(); const c = figma.createFrame(); p.appendChild(c); c.layoutSizingHorizontal = 'FILL';`, figma), /FILL can only be set/);
  await assert.rejects(runScript(`const c = figma.createComponent(); figma.combineAsVariants([c], figma.currentPage); figma.combineAsVariants([c], figma.currentPage);`, figma), /already combined/);
  await assert.rejects(runScript(`figma.currentPage = figma.root.children[1];`, figma), /setCurrentPageAsync/);
});
