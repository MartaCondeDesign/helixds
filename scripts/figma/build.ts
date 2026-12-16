/**
 * `pnpm figma:build <Name> [--out file.js] [--as "<Name> (test)"] [--json]` — prints ONE use_figma script that builds the component's whole Figma
 * set: page, every variant with its layers, bindings and colors, the set (one combineAsVariants), its BOOLEAN / TEXT /
 * INSTANCE_SWAP properties, the Propstar table and the doc card. One call instead of the 20 to 150 a build took (AI Speed:
 * ~43 s of agent time per Figma call, 2026-12-16).
 *
 * Inputs, all from code (root CLAUDE.md rule 8: Figma is reference only):
 *   .ai/figma-blueprint/{Name}.json   layers, auto layout, token bindings, text styles, icons, colors (pnpm figma:blueprint)
 *   .ai/maps/figma-map.json           which Figma property each prop is (pnpm docs:figma-map, the conversion standard)
 *   .ai/storybook-prop-order.json     the property order (pnpm figma:story-order)
 *   contracts/components/{Name}.json  figma.states, defaults
 *   {Name}.doc.ts                     the doc card's description (its purpose)
 *   packages/tokens/dist/helix.css    each light/dark color pair → the Theme variable that produces it
 * The plan goes to stderr first (variants, properties, colors it had to choose, gaps): read it before running the script.
 * The script refuses to touch a page that already has the set, and returns a `todo` list of what it couldn't close.
 * Then: Phase 6 audit (scripts/figma/audit-component.js) — the build is done when it passes.
 */
import { createRequire } from 'node:module';
import fs from 'fs';
import path from 'path';
import { ICON_STROKE_PX_BY_SIZE } from '../../packages/core/src/components/Icon/iconStroke.ts';
import type { Blueprint, BpNode, Paint } from './blueprint.ts';

const root = path.resolve(import.meta.dirname, '../..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')) as T;
const has = (p: string) => fs.existsSync(path.join(root, p));

// ── light / dark value of every semantic color token, from the built CSS ──
function colorTokens() {
  const css = fs.readFileSync(path.join(root, 'packages/tokens/dist/helix.css'), 'utf8');
  const darkStart = css.indexOf(':root[data-theme="dark"]');
  const decls = (chunk: string) => new Map([...chunk.matchAll(/(--helix-[\w-]+):\s*([^;]+);/g)].map(m => [m[1]!, m[2]!.trim()]));
  const light = decls(css.slice(0, darkStart)), dark = decls(css.slice(darkStart, css.indexOf('}', darkStart)));
  const resolve = (name: string, layer: Map<string, string>, depth = 0): string | undefined => {
    const value = layer.get(name) ?? light.get(name);
    const ref = value?.match(/^var\((--helix-[\w-]+)\)/)?.[1];
    return ref && depth < 20 ? resolve(ref, layer, depth + 1) : value;
  };
  const out: { name: string; light: string; dark: string }[] = [];
  for (const name of light.keys()) {
    if (!name.startsWith('--helix-color-')) continue;
    const l = hex(resolve(name, new Map())), d = hex(resolve(name, dark));
    if (l && d) out.push({ name: name.slice('--helix-color-'.length), light: l, dark: d });
  }
  return out;
}
/** The --helix-color-* a CSS var resolves to (a component var follows its var() chain), without the prefix. */
function colorVar(name: string): string | null {
  const css = fs.readFileSync(path.join(root, 'packages/tokens/dist/helix.css'), 'utf8');
  const light = new Map([...css.slice(0, css.indexOf(':root[data-theme="dark"]')).matchAll(/(--helix-[\w-]+):\s*([^;]+);/g)].map(m => [m[1]!, m[2]!.trim()]));
  for (let n: string | undefined = name, i = 0; n && i < 20; i++) {
    if (n.startsWith('--helix-color-')) return n.slice('--helix-color-'.length);
    n = light.get(n)?.match(/^var\((--helix-[\w-]+)\)/)?.[1];
  }
  return null;
}
function hex(v: string | undefined): string | null {
  if (!v) return null;
  v = v.trim().toLowerCase();
  let m = v.match(/^#([0-9a-f]{3})$/);
  if (m) return '#' + [...m[1]!].map(c => c + c).join('');
  m = v.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (m) return m[2] === '00' ? null : '#' + m[1];
  m = v.match(/^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (m) return '#' + m.slice(1, 4).map(x => Number(x).toString(16).padStart(2, '0')).join('');
  return null;
}

type Prop = { name: string; type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP'; default?: unknown; layer: string };
type Node = BpNode & { paint?: Paint & { strokeHidden?: boolean; stateLayer?: { fill: string; opacity: number } }; fixedWidth?: number };

export function plan(name: string) {
  const problems: string[] = [], notes: string[] = [];
  const bpFile = `.ai/figma-blueprint/${name}.json`;
  if (!has(bpFile)) throw new Error(`${bpFile} is missing — run pnpm figma:blueprint ${name} (Storybook running) first.`);
  const bp = read<Blueprint>(bpFile);
  const map = read<{ components: Record<string, Record<string, { figma: { name: string; type: string; values?: string[] }[] | null }>> }>('.ai/maps/figma-map.json').components[name];
  if (!map) throw new Error(`${name} is not in .ai/maps/figma-map.json — run pnpm docs:figma-map.`);
  const contract = read<any>(`contracts/components/${name}.json`);
  const order: string[] = (has('.ai/storybook-prop-order.json') ? read<any>('.ai/storybook-prop-order.json').components?.[name] : null) ?? Object.keys(map);
  const rank = (p: string) => { const i = order.indexOf(p); return i < 0 ? order.length + Object.keys(map).indexOf(p) : i; };
  const propsInOrder = Object.keys(map).sort((a, b) => rank(a) - rank(b));
  const defaults: Record<string, string> = Object.fromEntries((contract.props ?? []).map((p: any) => [p.name, String(p.default ?? (p.type?.includes('boolean') ? 'false' : ''))]));
  const prefix = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

  // ── the VARIANT axes, in order, then state ──
  const axes: { name: string; values: string[] }[] = [];
  for (const p of propsInOrder) for (const f of map[p]!.figma ?? []) if (f.type === 'VARIANT') axes.push({ name: f.name, values: f.values ?? [] });
  const states: string[] = contract.figma?.states ?? bp.states;
  if (bp.states.length > 1) axes.push({ name: 'state', values: states });
  const axisNames = new Set(axes.map(a => a.name));

  // ── the variants code measured, named the Figma way ──
  const parse = (k: string) => Object.fromEntries(k.split(', ').filter(Boolean).map(s => s.split('=') as [string, string]));
  const layers = (t: BpNode): BpNode[] => [t, ...t.children.flatMap(layers)];
  const strokeLayers = new Set<string>();
  for (const c of Object.values(bp.colors)) for (const [l, p] of Object.entries(c.light)) if (p.stroke) strokeLayers.add(l);
  const tokens = colorTokens();
  const picked = new Map<string, string>();
  const byName = new Map(tokens.map(t => [t.name, t]));
  const tokenFor = (light: string | undefined, dark: string | undefined, roles: string[], words: string[], where: string, declared?: string): string | null => {
    if (!light) return null;
    const pair = `${light}/${dark}`;
    // the token code declares for this layer (blueprint, first state), when this variant's color is still its color
    const own = declared ? byName.get(declared.split('.').slice(2).join('-')) : undefined;
    if (own && own.light === light && own.dark === (dark ?? light)) return `semantic.color.${own.name}`;
    for (const role of [...roles, '']) {
      const hits = tokens.filter(t => t.name.startsWith(role) && t.light === light && t.dark === (dark ?? light));
      if (!hits.length) continue;
      const score = (t: string) => words.filter(w => t.split('-').includes(w)).length * 10 - t.split('-').length;
      hits.sort((a, b) => score(b.name) - score(a.name) || a.name.localeCompare(b.name));
      const key = `${where}:${pair}`;
      if (!role) notes.push(`${where} ${pair}: no ${roles.join('/')} token has it — color-${hits[0]!.name} does (another role: check it)`);
      else if (hits.length > 1 && !picked.has(key)) { picked.set(key, hits[0]!.name); notes.push(`${where} ${pair}: picked color-${hits[0]!.name} over ${hits.slice(1, 4).map(h => 'color-' + h.name).join(', ')}`); }
      return `semantic.color.${hits[0]!.name}`;
    }
    problems.push(`${where}: no ${roles.map(r => r + '*').join(' / ')} token is ${light} in light and ${dark} in dark (a color-mix needs a state-layer, skill rule 2)`);
    return null;
  };

  const variants: { name: string; props: Record<string, string>; ring: boolean; tree: Node }[] = [];
  const seen = new Set<string>();
  for (const [key, colors] of Object.entries(bp.colors)) {
    const all = parse(key);
    const extra = Object.entries(all).filter(([k]) => !axisNames.has(k));
    if (extra.some(([k, v]) => v !== (defaults[k] || 'false'))) continue; // a spec axis Figma doesn't have (hideLabel → BOOLEAN): drawn at its default only
    const props = Object.fromEntries(axes.filter(a => a.name in all).map(a => [a.name, all[a.name]!]));
    const missing = axes.filter(a => !(a.name in all)).map(a => a.name);
    if (missing.length) { problems.push(`${key}: the blueprint has no ${missing.join(', ')} — add the axis to the spec in scripts/figma/expected-styles.ts`); continue; }
    const vname = axes.map(a => `${a.name}=${props[a.name]}`).join(', ');
    if (seen.has(vname)) continue; seen.add(vname);
    const treeKey = Object.keys(bp.trees).find(t => { const tp = parse(t); return Object.entries(tp).every(([k, v]) => k in all ? all[k] === v : v === (defaults[k] || 'false')); });
    if (!treeKey) { problems.push(`${vname}: no layer tree in the blueprint`); continue; }
    const words = Object.values(props).concat(props.disabled === 'true' ? ['disabled'] : []);
    const tree = structuredClone(bp.trees[treeKey]!) as Node;
    const sw = new Map<string, number>(); // a stroked layer's weight, for its stroke-less variants
    for (const t of Object.values(bp.trees)) for (const n of layers(t)) if (n.bind?.strokeWeight) sw.set(n.layer, n.bind.strokeWeight.value);
    (function annotate(n: Node, parent: Node | null) {
      const l = colors.light[n.layer] ?? {}, d = colors.dark[n.layer] ?? {};
      const where = `${vname} › ${n.layer}`;
      const paint: NonNullable<Node['paint']> = {};
      const mixA = l.mix && colorVar(l.mix.a), mixB = l.mix && colorVar(l.mix.b);
      if (l.mix && mixA && mixB) {
        // color-mix(a X%, b): b underneath, a on a state-layer at X% (skill rule 2)
        paint.fill = `semantic.color.${mixB}`;
        paint.stateLayer = { fill: `semantic.color.${mixA}`, opacity: Math.round(l.mix.pct) / 100 };
      } else if (l.fill) paint.fill = tokenFor(l.fill, d.fill, ['fill-'], words, where, n.vars?.fill) ?? undefined;
      if (l.stroke) paint.stroke = tokenFor(l.stroke, d.stroke, ['border-'], words, where, n.vars?.stroke) ?? undefined;
      else if (strokeLayers.has(n.layer)) {
        // border always (.ai/maps/patterns/border-always.md): no visible border here → the stroke takes the fill's color
        // and with no fill either (a ghost button), a hidden stroke: it still counts as the border (audit check 6)
        paint.stroke = paint.fill ?? 'semantic.color.fill-page';
        if (!paint.fill) paint.strokeHidden = true;
        n.bind = { ...(n.bind ?? {}), ...(n.bind?.strokeWeight ? {} : { strokeWeight: { value: sw.get(n.layer) ?? 1, figma: null, token: null } }) };
      }
      if (l.text) paint.text = tokenFor(l.text, d.text, n.kind === 'icon' ? ['icon-', 'text-'] : ['text-'], words, where, n.vars?.text) ?? undefined;
      if (l.opacity != null) paint.opacity = l.opacity;
      n.paint = paint;
      // Figma has no FILL child in a HUG parent: it hugs too
      if (parent) {
        if (n.sizing.h === 'FILL' && parent.sizing.h === 'HUG' && parent.layout?.mode === 'VERTICAL') n.sizing.h = 'HUG';
        if (n.sizing.v === 'FILL' && parent.sizing.v === 'HUG' && parent.layout?.mode === 'HORIZONTAL') n.sizing.v = 'HUG';
        if (n.sizing.h === 'FILL' && parent.sizing.h === 'HUG' && parent.layout?.mode === 'HORIZONTAL') n.sizing.h = 'HUG';
        if (n.sizing.v === 'FILL' && parent.sizing.v === 'HUG' && parent.layout?.mode === 'VERTICAL') n.sizing.v = 'HUG';
      }
      for (const c of n.children as Node[]) annotate(c, n);
    })(tree, null);
    // the root has no parent to fill: fullWidth is drawn at 600px (form-field width rule); otherwise it hugs
    if (tree.sizing.h === 'FILL') { tree.sizing.h = 'FIXED'; tree.fixedWidth = 600; }
    if (tree.sizing.v === 'FILL') tree.sizing.v = 'HUG';
    variants.push({ name: vname, props, ring: props.state === 'focus', tree });
  }
  if (!variants.length) problems.push('no variant to build');
  // the default variant first: Figma makes the first one the set's default
  const isDefault = (v: { props: Record<string, string> }) => Object.entries(v.props).filter(([k, x]) => (k === 'state' ? x !== 'default' : defaults[k] !== undefined && defaults[k] !== '' && x !== defaults[k])).length;
  variants.sort((a, b) => isDefault(a) - isDefault(b));

  // ── BOOLEAN / TEXT / INSTANCE_SWAP, in Storybook's order, each on its layer ──
  const layerNames = new Set(variants.flatMap(v => layers(v.tree).map(n => n.layer)));
  const suffix: Record<string, string> = read<any>('contracts/figma-conversion.json').partSuffix ?? {};
  const kebab = (s: string) => s.replace(/\.$/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const layerOf = (figmaName: string, type: string) => {
    const base = figmaName.replace(/\.$/, '');
    const part = base === 'children' ? 'label' : suffix[base] ?? kebab(base);
    const cands = [`${prefix}-${part}`, `${prefix}-${part}-text`, ...(base === 'children' || base === 'label' ? [`${prefix}-label`, `${prefix}-label-text`, `${prefix}-title`, `${prefix}-content`] : [])];
    if (type === 'TEXT') { for (const c of cands) if (layerNames.has(c) && variants.some(v => layers(v.tree).some(n => n.layer === c && n.kind === 'text'))) return c; }
    else if (type === 'INSTANCE_SWAP') { for (const c of cands) if (variants.some(v => layers(v.tree).some(n => n.layer === c && n.kind === 'icon'))) return c; }
    else for (const c of cands) if (layerNames.has(c)) return c;
    // the only text layer of a one-label component
    const texts = [...new Set(variants.flatMap(v => layers(v.tree).filter(n => n.kind === 'text').map(n => n.layer)))];
    if (type === 'TEXT' && (base === 'children' || base === 'label') && texts.length === 1) return texts[0]!;
    return cands[0]!;
  };
  const showHide: string[] = read<any>('contracts/figma-conversion.json').showHideBooleans ?? [];
  const properties: Prop[] = [];
  for (const p of propsInOrder) for (const f of map[p]!.figma ?? []) {
    if (f.type === 'VARIANT') continue;
    const type = f.type as Prop['type'];
    const layer = layerOf(f.name, type);
    const def = type === 'BOOLEAN' ? (showHide.includes(f.name) ? defaults[f.name] === 'true' : !(map[p]!.figma ?? []).some(x => x.type === 'INSTANCE_SWAP')) : undefined;
    if (!layerNames.has(layer)) problems.push(`${type} ${f.name}: no layer ${layer} in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's measured`);
    properties.push({ name: f.name, type, ...(def !== undefined ? { default: def } : {}), layer });
  }

  // ── Propstar table: rows = the look axes, columns = state (inside invalid), then the flags drawn at default ──
  // a flag is its own column group only when it's drawn at state=default alone (disabled always; indeterminate on
  // Checkbox has hover/focus, so there it's a row axis like any other)
  const FLAGS = ['disabled', 'isLoading', 'indeterminate'].filter(f => variants.filter(v => v.props[f] === 'true').every(v => (v.props.state ?? 'default') === 'default'));
  const colAxes = axes.filter(a => a.name === 'state' || a.name === 'invalid').map(a => a.name);
  const rowAxes = axes.map(a => a.name).filter(a => !colAxes.includes(a) && !FLAGS.includes(a));
  const product = (ks: string[]) => ks.reduce<Record<string, string>[]>((acc, k) => acc.flatMap(o => axes.find(a => a.name === k)!.values.map(v => ({ ...o, [k]: v }))), [{}]);
  const exists = (p: Record<string, string>) => variants.some(v => Object.entries(p).every(([k, x]) => v.props[k] === x));
  const flagsOff = Object.fromEntries(FLAGS.filter(f => axisNames.has(f)).map(f => [f, 'false']));
  const rows = product(rowAxes).filter(r => exists(r)).map(props => ({ props }));
  const cols = [
    ...product(colAxes).map(c => ({ props: { ...c, ...flagsOff } })),
    ...FLAGS.filter(f => axisNames.has(f)).map(f => ({ props: { ...flagsOff, [f]: 'true', ...(axisNames.has('state') ? { state: 'default' } : {}), ...(axisNames.has('invalid') ? { invalid: 'false' } : {}) } })),
  ].filter(c => rows.some(r => exists({ ...r.props, ...c.props })));

  // the layer that draws the focus ring: the contract's focus part when it is a layer, else the spec's target; a hidden
  // native input (Checkbox's) isn't a layer, so its visible control takes the ring
  const frameLayers = new Set(variants.flatMap(v => layers(v.tree).filter(n => n.kind === 'frame').map(n => n.layer)));
  const ring = [...(contract.a11y?.applied?.focus ?? []).map((f: { part: string }) => f.part), bp.ring].find(l => frameLayers.has(l))
    ?? [...frameLayers].find(l => /-(control|track|wrapper|box|field)$/.test(l)) ?? bp.trees[Object.keys(bp.trees)[0]!]?.layer;
  if (ring !== bp.ring) notes.push(`focus ring drawn on ${ring} (the focus target ${bp.ring} is not a layer)`);
  const docFile = path.join(root, `packages/core/src/components/${name}/${name}.doc.ts`);
  return {
    problems, notes, warnings: bp.warnings,
    build: {
      name, rootLayer: bp.trees[Object.keys(bp.trees)[0]!]?.layer, ring,
      iconStroke: ICON_STROKE_PX_BY_SIZE, variants, properties,
      setDescription: `Built by pnpm figma:build ${name} from code (blueprint ${new Date().toISOString().slice(0, 10)}).`,
    },
    propstar: { rows, cols, base: {} },
    docFile: fs.existsSync(docFile) ? docFile : null,
  };
}

const USE_FIGMA_MAX = 50_000;

/** States of one variant share its layer tree and differ only in paints: send each tree once (`trees`) and, per
 *  variant, its tree's index and its paints by layer id. build-component.js unpacks it before building. */
export function pack<B extends { variants: { tree: any }[] }>(build: B) {
  const trees: string[] = [];
  const variants = build.variants.map(({ tree, ...v }) => {
    const paints: Record<string, unknown> = {};
    const bare = JSON.stringify(tree, function (k, val) { if (k === 'paint') { paints[this.id] = val; return undefined; } return val; });
    let t = trees.indexOf(bare); if (t < 0) t = trees.push(bare) - 1;
    return { ...v, t, paints };
  });
  return { ...build, trees: trees.map(x => JSON.parse(x)), variants };
}

async function main() {
  const args = process.argv.slice(2);
  const name = args.find(a => !a.startsWith('--') && !['--out', '--as'].includes(args[args.indexOf(a) - 1]!));
  if (!name) { console.error('Usage: pnpm figma:build <Name> [--out file.js] [--as "<Name> (test)"] [--json]'); process.exit(1); }
  // --as: build under another page/set name (a trial run beside the real page, never touching it)
  const as = args.includes('--as') ? args[args.indexOf('--as') + 1]! : name;
  let p: ReturnType<typeof plan>;
  try { p = plan(name); } catch (e) { console.error(`❌ ${(e as Error).message}`); process.exit(1); }
  const description = p.docFile ? (await import(p.docFile)).doc?.purpose ?? '' : '';
  const scripts = path.join(root, 'scripts/figma');
  const builder = fs.readFileSync(path.join(scripts, 'build-component.js'), 'utf8').replace('__BUILD__', JSON.stringify(pack({ ...p.build, name: as })));
  const propstar = fs.readFileSync(path.join(scripts, 'propstar.js'), 'utf8').split('// ── drawing ──')[1]!.replace(/^[^\n]*\n/, '');
  const docCard = fs.readFileSync(path.join(scripts, 'doc-card.js'), 'utf8').replace(/^\/\*\*[\s\S]*?\*\/\n/, '')
    .replace('const CONFIGS = __CONFIG__;', `const CONFIGS = ${JSON.stringify([{ page: as, name: as, description, main: as }])};`);
  const script = [
    builder,
    `const table = await (async () => {\nconst CONFIG = { setId: built.setId, ...${JSON.stringify(p.propstar)} };\n${propstar}\n})();`,
    `const card = await (async () => {\n${docCard}\n})();`,
    `return { ...built, table, card };`,
  ].join('\n');
  // use_figma takes at most 50 000 characters of code: minify it (esbuild comes with tsx), wrapped so the top-level
  // await and return survive, and refuse a script that still doesn't fit
  const esbuild = createRequire(createRequire(import.meta.url).resolve('tsx/package.json'))('esbuild') as { transformSync: (code: string, o: object) => { code: string } };
  const min = `return await ${esbuild.transformSync(`(async () => {\n${script}\n})()`, { minify: true, loader: 'js' }).code.trim().replace(/;$/, '')};`;

  const v = p.build.variants.length, props = p.build.properties;
  const report = [
    `${name}: ${v} variants · ${p.build.properties.length} properties (${props.map(x => `${x.type} ${x.name} → ${x.layer}`).join(', ') || 'none'})`,
    `Propstar: ${p.propstar.rows.length} rows × ${p.propstar.cols.length} columns · doc card: ${description ? 'purpose from ' + path.relative(root, p.docFile!) : 'NO .doc.ts purpose'}`,
    ...(p.problems.length ? ['', `✗ ${p.problems.length} gap(s) the script can't close — fix the spec or the code first, or close them after the build:`, ...p.problems.map(x => '  ' + x)] : []),
    ...(p.warnings.length ? ['', `⚠ blueprint warnings:`, ...p.warnings.map(x => '  ' + x)] : []),
    ...(p.notes.length ? ['', `ℹ colors with more than one token of the same value (picked by the variant's words — check them):`, ...[...new Set(p.notes)].slice(0, 20).map(x => '  ' + x), ...(p.notes.length > 20 ? [`  … ${p.notes.length - 20} more`] : [])] : []),
  ].join('\n');
  console.error(report);
  if (v > 200) console.error(`\n⚠ ${v} variants in one call may time out — build it in two batches of variants if it does.`);
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
  if (args.includes('--json')) { console.log(JSON.stringify({ ...p, script: min }, null, 2)); return; }
  if (min.length > USE_FIGMA_MAX) console.error(`\n✗ ${min.length} characters after minifying: use_figma takes at most ${USE_FIGMA_MAX}. Build it in batches of variants (not automated yet).`);
  if (out) { fs.writeFileSync(out, min); console.error(`\n→ ${out} (${min.length} characters, limit ${USE_FIGMA_MAX}): pass it as use_figma's code, once.`); }
  else process.stdout.write(min);
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
