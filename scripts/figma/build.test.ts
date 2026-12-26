/**
 * `pnpm test:figma-build` — runs the script `pnpm figma:build` prints against a fake Figma (scripts/figma/fake-figma.ts),
 * for every component that has a blueprint in .ai/figma-blueprint/. No Figma file, no MCP: it catches the Plugin API
 * errors that cost agents the most time (unloaded fonts, FILL outside auto layout, a second combineAsVariants…) before
 * a real call does. It checks what the audit would check on the result: every color bound to Theme, every padding/gap
 * bound, the border in every variant, the focus ring, properties wired, the default variant first, one table, one card.
 * The audit itself runs too, at the end of the same script, on variables that hold their real light and dark values.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fakeFigma, runScript } from './fake-figma.ts';
import { pack, plan, scripts } from './build.ts';
import { findings, helixFile, rehearse } from './rehearse.ts';

const root = path.resolve(import.meta.dirname, '../..');
const blueprints = fs.existsSync(path.join(root, '.ai/figma-blueprint')) ? fs.readdirSync(path.join(root, '.ai/figma-blueprint')).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')) : [];

const calls = (name: string): string[] => JSON.parse(execFileSync('pnpm', ['-s', 'figma:build', name, '--json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 })).calls;
/** What the audit finds that isn't fixed yet, per component: a new finding fails the test, and so does a fixed one left here. */
const KNOWN: Record<string, RegExp[]> = {
};
// Held to "the audit passes": the components pnpm figma:rehearse found ready, and those whose known findings are listed above.
// The rest have gaps the builder can't close yet: their list is .ai/maps/figma-builder-coverage.json, not this test.
const coverage: { name: string; status: string }[] = fs.existsSync(path.join(root, '.ai/maps/figma-builder-coverage.json')) ? JSON.parse(fs.readFileSync(path.join(root, '.ai/maps/figma-builder-coverage.json'), 'utf8')).components : [];
const built = blueprints.filter(n => KNOWN[n] || coverage.find(c => c.name === n)?.status === 'ready');
for (const name of built) {
  test(`figma:build ${name} builds what the audit checks`, async () => {
    const p = plan(name);
    const figma = helixFile(p), all = calls(name);
    for (const c of all) assert.ok(c.length <= 50_000, `a call of ${c.length} characters`);
    const { result, audits } = await rehearse(all, figma);
    const set = await figma.getNodeByIdAsync(result.setId);
    // a component with no VARIANT axis (Modal) is one COMPONENT; every other one a set of its variants
    const single = p.build.variants.length === 1 && p.build.variants[0]!.name === '';
    assert.equal(set.type, single ? 'COMPONENT' : 'COMPONENT_SET');
    if (!single) assert.equal(set.children.length, p.build.variants.length);
    // the page sits at its alphabetical place, after Icons
    const names = figma.root.children.map((n: { name: string }) => n.name);
    const icons = names.indexOf('✨ Icons'); // its name in the real file
    assert.ok(icons >= 0 && names.indexOf(name) > icons, `page order: ${names.join(', ')}`);
    // default variant first
    if (!single) assert.equal(set.children[0].name, p.build.variants[0]!.name);
    // every visible fill / stroke bound, every non-zero padding / gap bound or reported
    const inner = (n: any): any[] => n.type === 'INSTANCE' ? [n] : [n, ...n.children.flatMap(inner)]; // an instance's layers are its own set's
    const nodes = (single ? [set] : set.children).flatMap(inner);
    for (const n of nodes) {
      for (const paint of [...(n.fills ?? []), ...(n.strokes ?? [])]) if (paint.type !== 'IMAGE') assert.ok(paint.boundVariables?.color, `${n.name}: unbound paint`); // a photo has no color
      if (n.type === 'INSTANCE') continue;
      for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing']) if (n[k]) assert.ok(n.boundVariables[k] || result.todo.some((t: string) => t.includes(k)), `${n.name} ${k} = ${n[k]} unbound`);
    }
    // the focus indicator: the two-shadow ring on every focus variant of a control with an outline (Button), the
    // shadow / focus glow on the field in every state code shows it (a field's focus and open: Combobox)
    for (const v of p.build.variants.filter(v => v.ring || v.glow)) {
      const comp = set.children.find((c: { name: string }) => c.name === v.name);
      const layer = v.glow?.layer ?? p.build.ring;
      const node = layer === p.build.rootLayer ? comp : comp.findAll(() => true).find((n: { name: string }) => n.name === layer);
      if (v.glow) assert.deepEqual(node?.effects.map((e: any) => e.spread), [v.glow.spread], `${v.name}: focus glow`);
      else assert.equal(node?.effects.filter((e: any) => !e.radius && e.spread > 0).length, 2, `${v.name}: focus ring`); // beside its own shadow, if it has one
    }
    // an absolute layer stays inside its parent at every width (the fullWidth chevron); a floating surface (it casts a
    // shadow: an open Popover beside its trigger) hangs outside on purpose, as in the audit
    const floats = (n: any) => (n.effects ?? []).some((e: any) => e.type === 'DROP_SHADOW' && e.radius > 0) || n.getSharedPluginData('helix', 'outside') === 'code';
    for (const n of nodes.filter((n: any) => n !== set && n.layoutPositioning === 'ABSOLUTE' && n.name !== 'state-layer' && !floats(n)))
      assert.ok(n.x >= 0 && n.x + n.width <= n.parent.width + 0.5, `${n.name}: x ${n.x} outside its ${n.parent.width}px parent`);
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
    if (single) assert.equal(result.table, null, 'one component: no table');
    else {
      assert.ok(result.table?.table, 'Propstar table');
      assert.deepEqual(result.table.unplaced, [], 'every variant sits in the table');
    }
    assert.ok(result.card?.[0]?.card, 'doc card');
    // every nested Helix component is an instance of its own set, with nothing left to do by hand
    const nested = (n: any): any[] => [...(n.kind === 'instance' ? [n] : []), ...n.children.flatMap(nested)];
    for (const v of p.build.variants) for (const n of nested(v.tree)) {
      const inst = inner(single ? set : set.children.find((c: any) => c.name === v.name)).find(x => x.name === n.layer);
      assert.equal(inst?.type, 'INSTANCE', `${v.name} › ${n.layer}`);
      assert.equal(inst.main.parent.name, n.of.component);
      for (const [k, x] of Object.entries(n.of.variant)) assert.equal(inst.main.variantProperties[k], x, `${n.layer} ${k}`);
    }
    assert.deepEqual(result.todo.filter((t: string) => /^.*› (?!.*icon \?).*(stands in|has no (variant|property))/.test(t)), []);
    // the audit ran, and finds nothing but the gaps already known
    assert.ok(audits.length, 'no audit');
    const found = findings(audits), known = KNOWN[name] ?? [];
    assert.deepEqual(found.filter(f => !known.some(k => k.test(f))), []);
    for (const k of known) assert.ok(found.some(f => k.test(f)), `${k} is fixed: take it off KNOWN`);
    assert.equal(audits.every(a => a.pass), known.length === 0);
    // a second run refuses: a rebuild would delete the instances other components hold
    const again = await runScript(all[0]!, figma);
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

test('a set that does not fit in one call is built in parts, each safe to repeat', async () => {
  const p = plan('Badge');
  const { build, audits } = scripts(p, { as: 'Badge', name: 'Badge', description: 'x', max: 26_000 }); // the last call alone (builder + table + card) is ~23 000 since 2026-12-17
  assert.ok(build.length > 1 && [...build, ...audits].every(c => c.length <= 26_000), `${build.map(c => c.length)}`);
  const figma = helixFile(p);
  const early = await runScript(build.at(-1)!, figma);
  assert.match(early.error, /0 of \d+ variants/); // nothing to combine yet
  for (const c of build.slice(0, -1)) { assert.ok((await runScript(c, figma)).stop); assert.ok((await runScript(c, figma)).stop); }
  const { result, audits: found } = await rehearse([build.at(-1)!, ...audits], figma);
  const set = await figma.getNodeByIdAsync(result.setId);
  assert.deepEqual(set.children.map((c: { name: string }) => c.name).sort(), p.build.variants.map(v => v.name).sort());
  assert.equal(set.children[0].name, p.build.variants[0]!.name);
  assert.deepEqual(findings(found), []);
});

test('pack sends what repeats once, and loses nothing', () => {
  const layer = { kind: 'text', bind: { paddingTop: { value: 4, figma: 'semantic.spacing.2xs' } }, none: null };
  const data = { a: [layer, { ...layer, kind: 'icon' }], b: layer, n: 0, t: '' };
  const { table, data: packed } = pack(data);
  const unpack = (x: any): any => Array.isArray(x) ? x.map(unpack) : !x || typeof x !== 'object' ? x : '$' in x ? unpack(table[x.$]) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, unpack(v)]));
  assert.deepEqual(unpack(packed), data);
  assert.equal(JSON.stringify({ table, packed }).match(/semantic\.spacing\.2xs/g)!.length, 1);
});

test('the property table shows states top to bottom: rows fullWidth > state, disabled, isLoading; columns variant > size', () => {
  const { rows, cols } = plan('Button').propstar;
  assert.deepEqual(Object.keys(cols[0]!.props), ['variant', 'size']);
  assert.equal(cols.length, 4 * 3);
  const row = (r: { props: Record<string, string> }) => r.props.disabled === 'true' ? 'disabled' : r.props.isLoading === 'true' ? 'isLoading' : r.props.state;
  const half = ['default', 'hover', 'press', 'focus', 'disabled', 'isLoading'];
  assert.deepEqual(rows.map(r => `${r.props.fullWidth}:${row(r)}`), [...half.map(h => `false:${h}`), ...half.map(h => `true:${h}`)]);
});

test('a list set draws options 2 to 7 as item instances, the last row without its border when code drops it', async () => {
  const p = plan('List');
  assert.deepEqual(p.build.variants.map(v => v.name), ['2', '3', '4', '5', '6', '7'].map(n => `options=${n}`));
  const figma = helixFile(p);
  const { result } = await rehearse(calls('List'), figma);
  const set = await figma.getNodeByIdAsync(result.setId);
  const rows = (v: string) => set.children.find((c: { name: string }) => c.name === v).children;
  for (const n of [2, 7]) {
    const r = rows(`options=${n}`);
    assert.equal(r.length, n);
    assert.ok(r.every((x: any) => x.type === 'INSTANCE' && x.mainComponent.parent.name === 'ListItem'));
    // :last-child — code's last row has no border, so the last instance has none
    assert.equal(r.at(-1).name, 'list-item (last)');
    assert.deepEqual(r.at(-1).strokes, []);
  }
  // the rows code renders keep their texts, the ones past them are at the item's defaults
  const two = p.build.variants.find(v => v.name === 'options=2')!.tree.children as any[];
  assert.deepEqual(two.map(r => r.of.props.label), ['Ana García', 'Pau Torres']);
  const seven = p.build.variants.find(v => v.name === 'options=7')!.tree.children as any[];
  assert.deepEqual(seven.slice(3).map(r => r.of.props), [{}, {}, {}, {}]);
  // a row's state comes from code: SegmentedControl's first option is checked, a disabled group's rows are disabled;
  // a row rests at state=default otherwise (itemsAtRest)
  const sc = plan('SegmentedControl').build.variants.find(v => v.name === 'options=3, disabled=true')!.tree.children as any[];
  assert.deepEqual(sc.map(r => [r.of.variant.checked, r.of.variant.state]), [['true', 'disabled'], ['false', 'disabled'], ['false', 'disabled']]);
  const menu = plan('Menu').build.variants.find(v => v.name === 'options=4, multiple=true')!.tree.children as any[];
  assert.ok(menu.every(r => r.of.component === 'MenuItem' && r.of.variant.state === 'default'));
});
