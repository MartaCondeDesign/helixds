/**
 * `pnpm figma:build <Name> [--out file.js] [--as "<Name> (test)"] [--audit] [--json]` — prints ONE use_figma script that builds the component's whole Figma
 * set: page, every variant with its layers, bindings and colors, the set (one combineAsVariants), its BOOLEAN / TEXT /
 * INSTANCE_SWAP properties, the Propstar table and the doc card. One call instead of the 20 to 150 a build took (AI Speed:
 * ~43 s of agent time per Figma call, 2026-12-16).
 *
 * Inputs, all from code (CLAUDE.md › Governance: Figma is reference only):
 *   .ai/figma-blueprint/{Name}.json   layers, auto layout, token bindings, text styles, icons, colors (pnpm figma:blueprint)
 *   .ai/maps/figma-map.json           which Figma property each prop is (pnpm docs:figma-map, the conversion standard)
 *   .ai/storybook-prop-order.json     the property order (pnpm figma:story-order)
 *   contracts/components/{Name}.json  figma.states, defaults
 *   {Name}.doc.ts                     the doc card's description (its purpose)
 *   .ai/figma-expected/{Name}.json    what the audit compares with (pnpm figma:expected)
 *   packages/tokens/dist/helix.css    each light/dark color pair → the Theme variable that produces it
 * The plan goes to stderr first (variants, properties, colors it had to choose, gaps): read it before running the script.
 * The script refuses to touch a page that already has the set, and returns a `todo` list of what it couldn't close.
 * The Phase 6 audit (scripts/figma/audit-component.js) runs at the end of the same script, and returns every failure at once:
 * the build is done when it passes. After a fix, `--audit` prints the audit alone.
 * use_figma takes at most 50 000 characters: a script that doesn't fit is split into as many calls as it needs (--out writes
 * {file}-1.js, {file}-2.js…, run in order), the audit in its own call(s) when it doesn't fit with the last one.
 */
import { createRequire } from 'node:module';
import fs from 'fs';
import path from 'path';
import { ICON_STROKE_PX_BY_SIZE } from '../../packages/core/src/components/Icon/iconStroke.ts';
import type { Blueprint, BpNode, Paint } from './blueprint.ts';
import { setComponent, delegateOf } from './prop-rule.ts';
import { SPECS } from './expected-styles.ts';

const layersOf = (t: BpNode): BpNode[] => [t, ...t.children.flatMap(layersOf)];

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

type Prop = { name: string; type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP'; default?: unknown; layer: string; when?: Record<string, string> };
type Node = Omit<BpNode, 'of'> & { of?: BpNode['of'] & { variant?: Record<string, string>; expose?: boolean }; paint?: Paint & { strokeHidden?: boolean; stateLayer?: { fill: string; opacity: number } }; fixedWidth?: number };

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

  // ── another Helix component inside this one: its code props → its Figma properties, by the same map ──
  const maps = read<{ components: Record<string, typeof map> }>('.ai/maps/figma-map.json').components;
  const inFigma = new Set(read<any>('contracts/figma-sync.json').components.filter((c: any) => c.inFigma).map((c: any) => c.name));
  const exposedChildren = new Set(Object.values(contract.figma?.childProps ?? {}).flat().map((c: any) => c.component));
  const uses = new Set<string>();
  // list-delegated (figma-conversion.json → listCount): the list is drawn by another Helix component (Select and
  // Combobox hand `options` to Menu). Code portals it out of the root, so the blueprint never sees it: the open
  // variants get an exposed instance of it under the field, the width of the field (audit check 12)
  setComponent(name, contract);
  const listProps: string[] = read<any>('contracts/figma-conversion.json').listCount?.props ?? [];
  const delegated = [...new Set(((contract.props ?? []) as { name: string }[]).filter(p => listProps.includes(p.name)).map(p => delegateOf(p.name)).filter((c): c is string => !!c))];
  const instanceOf = (of: NonNullable<BpNode['of']>) => {
    const { component: child, props: given } = of;
    uses.add(child);
    if (!inFigma.has(child)) problems.push(`${child} is used inside ${name} and isn't in Figma yet: build ${child} first (a placeholder frame stands in)`);
    const childContract = has(`contracts/components/${child}.json`) ? read<any>(`contracts/components/${child}.json`) : {};
    const variant: Record<string, string> = {}, props: Record<string, unknown> = {};
    for (const [p, x] of Object.entries(maps[child] ?? {})) for (const f of x.figma ?? []) {
      const value = given[p], def = childContract.props?.find((c: any) => c.name === p)?.default;
      if (f.type === 'VARIANT') {
        if (f.name === p) { const v = value ?? def; if (v !== undefined) variant[p] = String(v); }
        else if (f.values?.length === 2) variant[f.name] = f.values[value ? 1 : 0]!; // value. = empty / filled
      } else if (f.type === 'BOOLEAN') props[f.name] = /^hide[A-Z]/.test(p) ? !value : !!value;
      else if (f.type === 'TEXT') { if (value !== undefined && value !== '') props[f.name] = String(value); }
      else if (typeof value === 'string') props[f.name] = { icon: value };
    }
    return { component: child, variant, props, ...(exposedChildren.has(child) ? { expose: true } : {}) } as Node['of'];
  };

  // ── the VARIANT axes, in order, then state ──
  const axes: { name: string; values: string[] }[] = [];
  for (const p of propsInOrder) for (const f of map[p]!.figma ?? []) if (f.type === 'VARIANT') axes.push({ name: f.name, values: f.values ?? [] });
  const states: string[] = contract.figma?.states ?? bp.states;
  if (bp.states.length > 1) axes.push({ name: 'state', values: states });
  const axisNames = new Set(axes.map(a => a.name));
  // a list-count axis (options = 2…7, figma-conversion.json → listCount): code is measured once, with the story's rows;
  // each count is drawn from that tree, its rows instances of the item component (contract figma.childProps)
  // also any count of a child component's instances (AvatarGroup's avatars = 1…7): a VARIANT of whole numbers that the
  // contract's figma.childProps names an item for is drawn the same way
  const counted = (a: { name: string; values: string[] }) => a.values.length > 1 && a.values.every(x => /^\d+$/.test(x)) && !!contract.figma?.childProps?.[a.name.replace(/\.$/, '')]?.[0]?.component;
  const images = SPECS[name]?.images;
  const listAxis = axes.find(a => (map[a.name] as any)?.rule === 'list-count' || counted(a));
  const item: string | undefined = listAxis && contract.figma?.childProps?.[listAxis.name]?.[0]?.component;
  // with no item component (FAB's actions are its own buttons, not another Helix component) each row is drawn as code's
  // own row: a copy of a measured one, the rows past them one step further (owner 2026-12-26)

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
      // a disabled token shares its value with a live one (fill-disabled = the hover fill): only a disabled variant takes it
      const score = (t: string) => words.filter(w => t.split('-').includes(w)).length * 10 - t.split('-').length - (t.includes('disabled') && !words.includes('disabled') ? 100 : 0);
      hits.sort((a, b) => score(b.name) - score(a.name) || a.name.localeCompare(b.name));
      const key = `${where}:${pair}`;
      if (!role) notes.push(`${where} ${pair}: no ${roles.join('/')} token has it — color-${hits[0]!.name} does (another role: check it)`);
      else if (hits.length > 1 && !picked.has(key)) { picked.set(key, hits[0]!.name); notes.push(`${where} ${pair}: picked color-${hits[0]!.name} over ${hits.slice(1, 4).map(h => 'color-' + h.name).join(', ')}`); }
      return `semantic.color.${hits[0]!.name}`;
    }
    problems.push(`${where}: no ${roles.map(r => r + '*').join(' / ')} token is ${light} in light and ${dark} in dark (a color-mix needs a state-layer, skill rule 2)`);
    return null;
  };

  // ── a list's rows at one count: instances of its item component (Menu → MenuItem, List → ListItem) ──
  // The rows are the siblings code renders from the list prop (list-item, list-item 2…). Row i takes the texts, parts and
  // state (aria-checked, disabled) of the row code measured at i; rows past the measured ones are at the item's defaults.
  // Every row rests at state=default (listCount.itemsAtRest). When code's last row loses its border (:last-child), the
  // last instance does too, and is named `{row} (last)`.
  const figmaProps: Record<string, { type: string; properties: { name: string; type: string; values?: string[] }[] }> = has('.ai/figma-props.json') ? read<any>('.ai/figma-props.json').components : {};
  const itemProps = (child: string) => figmaProps[child]?.properties
    ?? Object.values(maps[child] ?? {}).flatMap(x => x.figma ?? []);
  const base = (l: string) => l.replace(/ \d+$/, '');
  const camelPart = (p: string) => p.replace(/\.$/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const itemRows = new Set<string>(); // the row layers drawn as item instances: their parts are the item's own (its audit)
  function listRows(tree: Node, n: number, child: string | undefined, vname: string) {
    const holder = layers(tree as BpNode).find(f => f.kind === 'frame' && f.children.some((c, i) => f.children.findIndex(d => base(d.layer) === base(c.layer)) !== i)) as Node | undefined;
    if (!holder) { problems.push(`${vname}: no repeated rows in the blueprint to draw${child ? ` as ${child} instances` : ''} — render at least two in the spec's story`); return; }
    const kids = holder.children as Node[];
    const b = base(kids.find((c, i) => kids.findIndex(d => base(d.layer) === base(c.layer)) !== i)!.layer);
    if (!child) return plainRows(holder, kids, b, n);
    // a row is a repeated sibling; one that holds something else where the others hold the item (AvatarGroup's "+2"
    // after its avatars) isn't a row: it stays after them
    const holds = (r: Node) => layers(r as BpNode).find(x => x.kind === 'instance' && x.of?.component === child) as Node | undefined;
    const same = kids.filter(c => base(c.layer) === b), anyHolds = same.some(r => holds(r));
    const rows = same.filter(r => !anyHolds || holds(r)), tail = same.filter(r => !rows.includes(r)), at = kids.indexOf(rows[0]!);
    itemRows.add(b);
    if (!inFigma.has(child) && !figmaProps[child]) problems.push(`${child} is the item of ${name}'s list and isn't in Figma yet: build ${child} first (a placeholder frame stands in)`);
    uses.add(child);
    const props = itemProps(child);
    const lastDiffers = rows.length > 1 && !!rows[0]!.paint?.stroke && !rows.at(-1)!.paint?.stroke;
    const partOf = (row: Node, prop: string) => layers(row as BpNode).find(x => x !== row && [`${b}-${camelPart(prop)}`, `${b}-${camelPart(prop)}-text`].includes(base(x.layer)));
    const restFlags = (rows.at(-1)!.flags ?? []).filter(f => f === 'disabled'); // what every row shares (a disabled group), not a selection
    const make = (row: Node | undefined, i: number): Node => {
      const last = i === n - 1;
      let of: Node['of'];
      const inner = row && row.kind !== 'instance' ? holds(row) : undefined; // the item wrapped in a row frame (a tooltip around an avatar)
      if (row?.kind === 'instance') of = structuredClone(row.of!);
      else if (inner) of = structuredClone(inner.of!);
      else {
        const flags = row?.flags ?? restFlags;
        const variant: Record<string, string> = {}, given: Record<string, unknown> = {};
        const hasProp = (p: string) => props.some(x => x.name === p);
        for (const p of props) {
          if (p.type === 'VARIANT') {
            if (p.name === 'state') variant.state = flags.includes('disabled') && !hasProp('disabled') && p.values?.includes('disabled') ? 'disabled' : 'default';
            else if (['checked', 'selected', 'disabled'].includes(p.name)) variant[p.name] = String(flags.includes(p.name as 'checked'));
            else if (p.name.endsWith('.') && row) variant[p.name] = String(!!partOf(row, p.name));
          } else if (!row) continue;
          else if (p.type === 'TEXT') {
            const t = row.kind === 'text' && p.name === 'label' ? row : partOf(row, p.name);
            if (t?.kind === 'text' && t.text) given[p.name] = t.text;
          } else if (p.type === 'BOOLEAN') given[p.name] = !!partOf(row, p.name);
          else if (p.type === 'INSTANCE_SWAP') { const ic = partOf(row, p.name); if (ic?.kind === 'icon' && ic.icon?.name) given[p.name] = { icon: ic.icon.name }; }
        }
        of = { component: child, variant, props: given as any };
      }
      // items inside a list rest at state=default: hover, press and selected are the item's own states (audit check 12)
      if (of!.variant?.state && ['hover', 'press', 'selected'].includes(of!.variant.state)) of!.variant.state = 'default';
      if (last && lastDiffers) (of as any).noStroke = true;
      return { layer: last && lastDiffers ? `${b} (last)` : i ? `${b} ${i + 1}` : b, kind: 'instance', id: row?.id ?? '', size: row?.size ?? rows[0]!.size, sizing: { ...rows[0]!.sizing }, children: [], of } as unknown as Node;
    };
    const drawn = Array.from({ length: n }, (_, i) => make(rows[i], i));
    holder.children = [...kids.slice(0, at).filter(c => base(c.layer) !== b), ...drawn, ...tail.map((t, i) => ({ ...t, layer: `${b} (end)${i ? ` ${i + 1}` : ''}` })), ...kids.slice(at).filter(c => base(c.layer) !== b)] as BpNode[];
  }

  // the rows as code draws them, no instance: row i is code's row i; a row past the measured ones copies the last, its
  // layers renamed, and an absolute row (FAB's actions stacked above the trigger) sits one more step away
  function plainRows(holder: Node, kids: Node[], b: string, n: number) {
    const rows = kids.filter(c => base(c.layer) === b), at = kids.indexOf(rows[0]!);
    const step = (k: 'x' | 'y' | 'right' | 'bottom') => { const [p, q] = rows.slice(-2).map(r => r.absolute?.[k]); return p != null && q != null ? q - p : 0; };
    const rename = (x: Node, i: number): Node => ({ ...x, layer: i ? `${base(x.layer)} ${i + 1}` : base(x.layer), children: (x.children as Node[]).map(c => rename(c, i)) } as Node);
    const drawn = Array.from({ length: n }, (_, i) => {
      const from = rows[Math.min(i, rows.length - 1)]!, past = i - (rows.length - 1);
      const row = rename(structuredClone(from), i);
      if (past > 0 && row.absolute) for (const k of ['x', 'y', 'right', 'bottom'] as const) if (row.absolute[k] != null) row.absolute[k] = row.absolute[k]! + step(k) * past;
      return row;
    });
    holder.children = [...kids.slice(0, at).filter(c => base(c.layer) !== b), ...drawn, ...kids.slice(at).filter(c => base(c.layer) !== b)] as BpNode[];
  }

  const variants: { name: string; props: Record<string, string>; ring: boolean; glow?: { layer: string; spread: number }; tree: Node }[] = [];
  const seen = new Set<string>();
  for (const [key, colors] of Object.entries(bp.colors)) {
    const all = parse(key);
    const extra = Object.entries(all).filter(([k]) => !axisNames.has(k));
    if (extra.some(([k, v]) => v !== (defaults[k] || 'false'))) continue; // a spec axis Figma doesn't have (hideLabel → BOOLEAN): drawn at its default only
    const props = Object.fromEntries(axes.filter(a => a.name in all).map(a => [a.name, all[a.name]!]));
    // a part code draws on a canvas (Chart): one variant per picture figma:images rendered, each with its own counts
    const combos = images ? images.combos().filter(c => Object.entries(all).every(([k, v]) => !(k in c.props) || c.props[k] === v)) : null;
    const missing = axes.filter(a => !(a.name in all) && a !== listAxis && !combos?.some(c => a.name in c.props)).map(a => a.name);
    if (missing.length) { problems.push(`${key}: the blueprint has no ${missing.join(', ')} — add the axis to the spec in scripts/figma/expected-styles.ts`); continue; }
    for (const run of combos ? combos.map(combo => ({ count: null as string | null, combo })) : (listAxis ? listAxis.values : [null]).map(count => ({ count, combo: null }))) {
    let count = run.count; const combo = run.combo;
    if (count) props[listAxis!.name] = count;
    if (combo) Object.assign(props, combo.props);
    const vname = axes.map(a => `${a.name}=${props[a.name]}`).join(', ');
    if (seen.has(vname)) continue; seen.add(vname);
    const treeKey = Object.keys(bp.trees).find(t => { const tp = parse(t); return Object.entries(tp).every(([k, v]) => k in all ? all[k] === v : v === (defaults[k] || 'false')); });
    if (treeKey === undefined) { problems.push(`${vname}: no layer tree in the blueprint`); continue; }
    const words = Object.values(props).concat(props.disabled === 'true' ? ['disabled'] : []);
    const tree = structuredClone(bp.trees[treeKey]!) as Node;
    // a variant code draws with no rows (FAB collapsed: the actions aren't on screen) exists at the first count only
    const repeats = (t: BpNode) => layers(t).some(f => f.kind === 'frame' && f.children.some((c, i) => f.children.findIndex(d => base(d.layer) === base(c.layer)) !== i));
    if (count && !repeats(tree as BpNode)) { if (count !== listAxis!.values[0]) continue; count = null; }
    const sw = new Map<string, number>(); // a stroked layer's weight, for its stroke-less variants
    for (const t of Object.values(bp.trees)) for (const n of layers(t)) if (n.bind?.strokeWeight) sw.set(n.layer, n.bind.strokeWeight.value);
    (function annotate(n: Node, parent: Node | null) {
      if (n.kind === 'instance') { n.of = instanceOf(n.of!); return; } // its colors and layers are its own set's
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
      if (n.kind === 'icon' && !n.icon?.name && !n.icon?.svg) problems.push(`${n.layer}: its svg isn't a Tabler icon (a spinner): no icon to place — a placeholder frame stands in`);
      // Figma has no FILL child in a HUG parent: it hugs too — or, when its own children need its width to spread
      // (Calendar's header: button, title, button), it's drawn at the width code gives it
      if (parent) {
        if (n.sizing.h === 'FILL' && parent.sizing.h === 'HUG' && n.kind === 'frame' && n.layout?.mode === 'HORIZONTAL' && n.size.w && (n.layout.primary === 'SPACE_BETWEEN' || n.children.some(c => c.sizing.h === 'FILL'))) {
          n.sizing.h = 'FIXED'; n.bind = { ...(n.bind ?? {}), width: { value: n.size.w, figma: null, token: null } };
        }
        if (n.sizing.h === 'FILL' && parent.sizing.h === 'HUG' && parent.layout?.mode === 'VERTICAL') n.sizing.h = 'HUG';
        if (n.sizing.v === 'FILL' && parent.sizing.v === 'HUG' && parent.layout?.mode === 'HORIZONTAL') n.sizing.v = 'HUG';
        if (n.sizing.h === 'FILL' && parent.sizing.h === 'HUG' && parent.layout?.mode === 'HORIZONTAL') n.sizing.h = 'HUG';
        if (n.sizing.v === 'FILL' && parent.sizing.v === 'HUG' && parent.layout?.mode === 'VERTICAL') n.sizing.v = 'HUG';
      }
      for (const c of n.children as Node[]) annotate(c, n);
    })(tree, null);
    if (count) listRows(tree, Number(count), item, vname);
    if (combo) {
      const pic = layers(tree as BpNode).find(n => n.layer === images!.part) as Node | undefined;
      if (!pic) problems.push(`${vname}: no ${images!.part} layer to draw the picture in`);
      // '@variant': the variant's own name, filled in by the script, so every canvas layer is the same and is sent once
      else { pic.kind = 'frame'; pic.children = []; (pic as any).image = '@variant'; delete pic.layout; }
      const child: string | undefined = contract.figma?.childProps?.[combo.rows.axis]?.[0]?.component;
      listRows(tree, combo.rows.names.length, child, vname);
      // each row's name, as the picture shows it (Series 1…, a donut's slices)
      let i = 0;
      for (const n of layers(tree as BpNode) as Node[]) if (n.kind === 'instance' && n.of?.component === child) (n.of as any).props = { ...(n.of as any).props, label: combo.rows.names[i++] };
    }
    if (delegated.length && (props.state === 'open' || !(bp.states ?? []).includes('open'))) {
      const at = tree.children.findIndex(c => layers(c).some(n => n.layer === bp.ring || n.layer === `${prefix}-wrapper` || n.layer === `${prefix}-trigger`));
      for (const child of delegated) {
        const inst: Node = { layer: child, kind: 'instance', id: `${child}-list`, size: { w: tree.size.w, h: 0 }, sizing: { h: 'FILL', v: 'HUG' }, children: [], of: instanceOf({ component: child, props: {} }) } as unknown as Node;
        inst.of!.expose = true;
        tree.children.splice(at < 0 ? tree.children.length : at + 1, 0, inst);
      }
    }
    // the root has no parent to fill: fullWidth is drawn at 600px (form-field width rule); otherwise it hugs
    if (tree.sizing.h === 'FILL') { tree.sizing.h = 'FIXED'; tree.fixedWidth = 600; }
    // a component that is a drawing (Spinner): a fixed square the size of its <svg>, like code's width/height
    const art = tree.children.length === 1 && tree.children[0]!.kind === 'icon' && tree.children[0]!.icon?.svg ? tree.children[0]! : null;
    if (art) { tree.sizing = { h: 'FIXED', v: 'FIXED' }; tree.bind = { ...(tree.bind ?? {}), width: { value: art.icon!.size, figma: null, token: null }, height: { value: art.icon!.size, figma: null, token: null } }; }
    if (tree.sizing.v === 'FILL') tree.sizing.v = 'HUG';
    // the focus indicator code draws in this state: an outline → Figma's ring (focus state); a spread-only glow on a
    // field → the shadow / focus effect style on that layer, in every state code shows it (a field's open state too)
    const rings = Object.entries(colors.light ?? {}).filter(([, x]) => (x as Paint).ring);
    const glowAt = rings.find(([, x]) => (x as Paint).ring!.startsWith('glow:'));
    const outlined = rings.some(([, x]) => (x as Paint).ring === 'outline');
    const glow = !outlined && glowAt ? { layer: glowAt[0], spread: Number((glowAt[1] as Paint).ring!.slice(5)) } : undefined;
    variants.push({ name: vname, props: { ...props }, ring: props.state === 'focus' && !glow, ...(glow ? { glow } : {}), tree });
    }
  }
  if (!variants.length) problems.push('no variant to build');
  // only the components the drawn variants hold (a list's rows took Avatar and IconButton into ListItem)
  const held = new Set(variants.flatMap(v => layers(v.tree as BpNode).filter(x => x.kind === 'instance').map(x => x.of!.component)));
  for (const u of [...uses]) if (!held.has(u)) uses.delete(u);
  // the default variant first: Figma makes the first one the set's default
  const isDefault = (v: { props: Record<string, string> }) => Object.entries(v.props).filter(([k, x]) => (k === 'state' ? x !== 'default' : defaults[k] !== undefined && defaults[k] !== '' && x !== defaults[k])).length;
  variants.sort((a, b) => isDefault(a) - isDefault(b));

  // ── BOOLEAN / TEXT / INSTANCE_SWAP, in Storybook's order, each on its layer ──
  const layerNames = new Set(variants.flatMap(v => layers(v.tree).map(n => n.layer)));
  const suffix: Record<string, string> = read<any>('contracts/figma-conversion.json').partSuffix ?? {};
  const kebab = (s: string) => s.replace(/\.$/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  // ── which layer a Figma property shows or fills: found by the PART's name, whatever the component's prefix ──
  // Code names parts after the element, not always after the component (RadioGroup's legend is radio-legend, RadioButton's
  // label radio-item-label): a candidate is any layer whose name ENDS with the part, the shortest first (radio-description,
  // the group's, before radio-item-description, an option's). A part can go by another name (label → legend / title,
  // children → body / content, count → counter, a show* BOOLEAN → the part it shows, an *-button → the part without it),
  // and a TEXT goes to the text inside the part ({part}-text). value and placeholder are the field's one text.
  const ALIASES: Record<string, string[]> = {
    label: ['label', 'legend', 'title', 'header'], children: ['body', 'content', 'panel', 'label', 'title'],
    count: ['counter', 'count'], max: ['overflow', 'more'], value: ['value', 'field', 'trigger-label', 'input'], placeholder: ['placeholder', 'field', 'trigger-label', 'input'],
  };
  const drawnLayers = [...new Map(variants.flatMap(v => layers(v.tree as BpNode)).filter(n => !/ \d+$/.test(n.layer)).map(n => [n.layer, n])).values()];
  const inInstanceRow = (l: string) => itemRows.has(l.replace(/ \d+$|\s\(last\)$/, ''));
  const layerOf = (figmaName: string, type: string) => {
    const base = figmaName.replace(/\.$/, '');
    if (bp.layerFor?.[base] && layerNames.has(bp.layerFor[base]!)) return bp.layerFor[base]!;
    // the layer that shows the text the blueprint rendered this prop with (Modal's secondaryActionLabel 'Cancel': the
    // Button instance labelled Cancel), when the part isn't named after the prop
    const shownText = bp.shown?.[base];
    if (shownText) {
      const hit = variants.flatMap(v => layers(v.tree as BpNode)).find(n => (n.kind === 'text' && n.text === shownText) || (n.kind === 'instance' && Object.values((n.of as { props?: Record<string, unknown> } | undefined)?.props ?? {}).includes(shownText)));
      if (hit && (type !== 'TEXT' || hit.kind === 'text')) return hit.layer;
    }
    const own = base === 'children' ? 'label' : suffix[base] ?? kebab(base);
    const stem = own.replace(/^show-/, '').replace(/-(button|text|label)$/, '');
    const parts = [...new Set([own, stem, ...(ALIASES[base] ?? []), ...(ALIASES[stem] ?? []), ...(ALIASES[own] ?? [])])];
    const kindOk = (n: BpNode) => type === 'TEXT' ? n.kind === 'text' : type === 'INSTANCE_SWAP' ? n.kind === 'icon' : true;
    for (const part of parts) {
      // the component's own name first (input-label), then any layer ending with the part, shortest first
      const exact = [`${prefix}-${part}`, `${prefix}-${part}-text`].map(c => drawnLayers.find(n => n.layer === c && kindOk(n))).find(Boolean);
      if (exact) return exact.layer;
      const ends = drawnLayers.filter(n => !inInstanceRow(n.layer) && (n.layer.endsWith(`-${part}`) || n.layer.endsWith(`-${part}-text`)) && kindOk(n))
        .sort((a, b) => a.layer.length - b.layer.length);
      if (ends.length) return ends[0]!.layer;
    }
    // the only text layer of a one-label component, the only icon of a one-icon component
    if (type === 'TEXT' && (base === 'children' || base === 'label')) { const t = drawnLayers.filter(n => n.kind === 'text'); if (t.length === 1) return t[0]!.layer; }
    if (type === 'INSTANCE_SWAP') { const ic = drawnLayers.filter(n => n.kind === 'icon'); if (ic.length === 1) return ic[0]!.layer; }
    // a slot for any element (Popover's trigger, Tooltip's children): the one instance the root holds directly
    if (type === 'INSTANCE_SWAP') { const direct = [...new Set(variants.flatMap(v => (v.tree as BpNode).children.filter(n => n.kind === 'instance').map(n => n.layer)))]; if (direct.length === 1) return direct[0]!; }
    return `${prefix}-${own}`;
  };
  const showHide: string[] = read<any>('contracts/figma-conversion.json').showHideBooleans ?? [];
  const properties: Prop[] = [];
  for (const p of propsInOrder) for (const f of map[p]!.figma ?? []) {
    if (f.type === 'VARIANT') continue;
    const type = f.type as Prop['type'];
    const layer = layerOf(f.name, type);
    const def = type === 'BOOLEAN' ? (showHide.includes(f.name) ? defaults[f.name] === 'true' : !(map[p]!.figma ?? []).some(x => x.type === 'INSTANCE_SWAP')) : undefined;
    if (!layerNames.has(layer)) problems.push(`${type} ${f.name}: no layer ${layer} in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's measured`);
    // value and placeholder fill the field's one text: placeholder while the value. axis is empty, value otherwise
    const valueAxis = axes.find(x => /^value\.?$/.test(x.name) && x.values.includes('empty'));
    const shared = valueAxis && ['value', 'placeholder'].includes(f.name) && layerOf('value', 'TEXT') === layerOf('placeholder', 'TEXT');
    const when = bp.propertyWhen?.[f.name] ?? (shared ? { [valueAxis!.name]: f.name === 'placeholder' ? 'empty' : valueAxis!.values.find(x => x !== 'empty')! } : undefined);
    properties.push({ name: f.name, type, ...(def !== undefined ? { default: def } : {}), layer, ...(when ? { when } : {}) });
  }

  // ── Propstar table: states top to bottom (owner 2026-12-25): rows = the layout axes (fullWidth, orientation) > invalid >
  // state, then the flags drawn at default as their own groups; columns = the look axes (variant > size > the rest) ──
  // a flag is its own row group only when it's drawn at state=default alone (disabled always; indeterminate on
  // Checkbox has hover/focus, so there it's a column axis like any other)
  const FLAGS = ['disabled', 'isLoading', 'indeterminate'].filter(f => variants.filter(v => v.props[f] === 'true').every(v => (v.props.state ?? 'default') === 'default'));
  // the layout axes (how wide, which way) are the outermost row group: Input, Select, Textarea… and the groups'
  // orientation are drawn the same way
  const outerAxes = TABLE_OUTER_ROWS.filter(n => axes.some(a => a.name === n));
  const stateAxes = axes.filter(a => a.name === 'state' || a.name === 'invalid').map(a => a.name);
  const lookAxes = axes.map(a => a.name).filter(a => !stateAxes.includes(a) && !FLAGS.includes(a) && !outerAxes.includes(a));
  const product = (ks: string[]) => ks.reduce<Record<string, string>[]>((acc, k) => acc.flatMap(o => axes.find(a => a.name === k)!.values.map(v => ({ ...o, [k]: v }))), [{}]);
  const exists = (p: Record<string, string>) => variants.some(v => Object.entries(p).every(([k, x]) => v.props[k] === x));
  const flagsOff = Object.fromEntries(FLAGS.filter(f => axisNames.has(f)).map(f => [f, 'false']));
  const cols = product(lookAxes).filter(c => exists(c)).map(props => ({ props }));
  const rows = product(outerAxes).flatMap(outer => [
    ...product(stateAxes).map(r => ({ props: { ...outer, ...r, ...flagsOff } })),
    ...FLAGS.filter(f => axisNames.has(f)).map(f => ({ props: { ...outer, ...flagsOff, [f]: 'true', ...(axisNames.has('state') ? { state: 'default' } : {}), ...(axisNames.has('invalid') ? { invalid: 'false' } : {}) } })),
  ]).filter(r => cols.some(c => exists({ ...c.props, ...r.props })));

  // the layer that draws the focus ring: the contract's focus part when it is a layer, else the spec's target; a hidden
  // native input (Checkbox's) isn't a layer, so its visible control takes the ring
  const frameLayers = new Set(variants.flatMap(v => layers(v.tree).filter(n => n.kind === 'frame').map(n => n.layer)));
  const ring = [...(contract.a11y?.applied?.focus ?? []).map((f: { part: string }) => f.part), bp.ring].find(l => frameLayers.has(l))
    ?? [...frameLayers].find(l => /-(control|track|wrapper|box|field)$/.test(l)) ?? bp.trees[Object.keys(bp.trees)[0]!]?.layer;
  if (ring !== bp.ring) notes.push(`focus ring drawn on ${ring} (the focus target ${bp.ring} is not a layer)`);
  const docFile = path.join(root, `packages/core/src/components/${name}/${name}.doc.ts`);
  return {
    problems: [...new Set(problems)], notes, warnings: bp.warnings, states, defaults, itemRows: [...itemRows],
    build: {
      name, rootLayer: bp.trees[Object.keys(bp.trees)[0]!]?.layer, ring,
      iconStroke: ICON_STROKE_PX_BY_SIZE, variants, properties, uses: [...uses],
      setDescription: `Built by pnpm figma:build ${name} from code (blueprint ${new Date().toISOString().slice(0, 10)}).`,
    },
    propstar: { rows, cols, base: {} },
    docFile: fs.existsSync(docFile) ? docFile : null,
  };
}

/** Propstar: the layout axes drawn as the outermost row group, before invalid and state (owner 2026-12-25: states top to bottom). */
export const TABLE_OUTER_ROWS = ['fullWidth', 'orientation'];
const USE_FIGMA_MAX = 50_000;

const MAX_VARIANTS = 200; // more in one call may time out

/** What repeats in `data` — a layer, its bindings, its paints, a long token name — is sent once, in `table`, and `{ $: i }`
 *  stands for entry i. The variants of a set are mostly the same layers: Button goes from 139 000 characters to what its
 *  differences take. build-component.js and the audit unpack it. */
export function pack(data: unknown) {
  const seen = new Map<string, number>();
  const worth = (x: unknown, k: string) => k.length > 12 && (typeof x === 'object' || typeof x === 'string');
  (function count(x: unknown) {
    if (x === null || (typeof x !== 'object' && typeof x !== 'string')) return;
    const k = JSON.stringify(x), n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    if (!n && typeof x === 'object') Object.values(x as object).forEach(count); // its parts count once per distinct owner
  })(data);
  const table: unknown[] = [], at = new Map<string, number>();
  const put = (x: any): any => {
    if (x === null || (typeof x !== 'object' && typeof x !== 'string')) return x;
    const k = JSON.stringify(x);
    const body = () => typeof x === 'string' ? x : Array.isArray(x) ? x.map(put) : Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([p, v]) => [p, put(v)]));
    if (seen.get(k)! < 2 || !worth(x, k)) return body();
    if (!at.has(k)) { const b = body(); at.set(k, table.push(b) - 1); }
    return { $: at.get(k) };
  };
  const packed = put(data);
  return { table, data: packed };
}

/** Only what the script reads: the blueprint's own bookkeeping (ids, measured sizes, token names) stays here. */
function slim(n: Node): unknown {
  const { layer, kind, text, icon, of, layout, sizing, absolute, textAlign, bind, textStyle, paint, fixedWidth, font, shadow, image } = n as Node & { font?: unknown; shadow?: string; image?: boolean };
  return {
    layer, kind, sizing,
    ...(text !== undefined ? { text } : {}), ...(icon ? { icon } : {}), ...(of ? { of } : {}), ...(layout ? { layout } : {}), ...(absolute ? { absolute } : {}),
    ...(textAlign && textAlign !== 'LEFT' ? { textAlign } : {}), ...(textStyle !== undefined ? { textStyle } : {}), ...(fixedWidth ? { fixedWidth } : {}), ...(font ? { font } : {}), ...(shadow ? { shadow } : {}), ...(image ? { image } : {}),
    ...(bind ? { bind: Object.fromEntries(Object.entries(bind).map(([k, b]) => [k, { value: b.value, figma: b.figma }])) } : {}),
    ...(paint && Object.keys(paint).length ? { paint } : {}),
    ...(n.children.length ? { children: (n.children as Node[]).map(slim) } : {}),
  };
}

/** A script as use_figma takes it: minified (esbuild comes with tsx), wrapped so the top-level await and return survive. */
function minify(script: string) {
  const esbuild = createRequire(createRequire(import.meta.url).resolve('tsx/package.json'))('esbuild') as { transformSync: (code: string, o: object) => { code: string } };
  return `return await ${esbuild.transformSync(`(async () => {\n${script}\n})()`, { minify: true, loader: 'js', charset: 'utf8' }).code.trim().replace(/;$/, '')};`;
}

/** The use_figma scripts, in the order to run them, each under the limit. */
export function scripts(p: ReturnType<typeof plan>, opts: { as: string; name: string; description: string; auditOnly?: boolean; max?: number }) {
  const max = opts.max ?? USE_FIGMA_MAX, dir = path.join(root, 'scripts/figma');
  const file = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
  const builderCode = file('build-component.js'), auditCode = file('audit-component.js');
  const propstar = file('propstar.js').split('// ── drawing ──')[1]!.replace(/^[^\n]*\n/, '');
  const docCard = file('doc-card.js').replace(/^\/\*\*[\s\S]*?\*\/\n/, '')
    .replace('const CONFIGS = __CONFIG__;', `const CONFIGS = ${JSON.stringify([{ page: opts.as, name: opts.as, description: opts.description, main: opts.as }])};`);
  // replacements are functions: a `$&` in the data must not be read as a pattern
  const fill = (code: string, key: string, value: string) => code.replace(key, () => value);

  // ── the audit, with what code measures (pnpm figma:expected) ──
  const expectedFile = `.ai/figma-expected/${opts.name}.json`;
  const { $comment: _, colors = {}, layout = {}, ...rest } = has(expectedFile) ? read<any>(expectedFile) : { states: p.states } as any;
  // measured by an axis Figma doesn't have as a variant (Switch's hideLabel is a BOOLEAN): only its default is in the set
  const axes = new Set(p.build.variants.flatMap(v => Object.keys(v.props)));
  const inSet = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => {
    const pairs = k.split(', ').filter(Boolean).map(x => x.split('=') as [string, string]), extra = pairs.filter(([a]) => !axes.has(a));
    if (extra.some(([a, x]) => x !== (p.defaults[a] || 'false'))) return [];
    const k2 = pairs.filter(([a]) => axes.has(a)).map(x => x.join('=')).join(', ');
    // measured without an axis the set has (a list's count: code is measured once, at the story's rows): it holds for
    // every variant with the rest of its values
    if (p.build.variants.some(x => x.name === k2)) return [[k2, v]];
    const own = pairs.filter(([a]) => axes.has(a));
    return p.build.variants.filter(x => own.every(([a, y]) => x.props[a] === y)).map(x => [x.name, v]);
  })) as Record<string, T>;
  const auditScript = (setId: string, expected: object) =>
    `await (async () => {\n${fill(fill(auditCode, "'__SET_ID__'", setId), '__EXPECTED__', `(({ table, data }) => (function u(x) { return Array.isArray(x) ? x.map(u) : !x || typeof x !== 'object' ? x : '$' in x ? u(table[x.$]) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, u(v)])); })(data))(${JSON.stringify(pack(expected))})`)}\n})()`;
  const findSet = `await (async () => { const p = figma.root.children.find(p => p.name.trim() === ${JSON.stringify(opts.as)}); if (!p) throw new Error('no page ' + ${JSON.stringify(opts.as)}); await p.loadAsync(); return p.findAllWithCriteria({ types: ['COMPONENT_SET'] }).find(s => s.name === ${JSON.stringify(opts.as)}).id; })()`;
  // a list's rows are item instances: their layers' colors and sizes are checked on the item's own set, not here
  const ownLayers = <T,>(o: Record<string, Record<string, T>>) => Object.fromEntries(Object.entries(o).map(([k, ls]) => [k, Object.fromEntries(Object.entries(ls).filter(([l]) => !p.itemRows.some(b => l === b || l.startsWith(b + '-'))))]));
  const ownColors = Object.fromEntries(Object.entries(colors as Record<string, { light: Record<string, unknown>; dark: Record<string, unknown> }>).map(([k, c]) => [k, { ...c, light: ownLayers({ x: c.light }).x, dark: ownLayers({ x: c.dark }).x }]));
  // a part code SWAPS for another when the blueprint renders its optional parts (Checkbox: the error message takes the
  // description's place): the variant drawn from the blueprint has the one and not the other, and so does code; the
  // expected file, measured without those args, still names the other. Only a swap is dropped (the blueprint has a
  // layer expected lacks AND lacks one it has): a layer the builder fails to draw is still the blueprint's, so it's checked
  const bpLayers = new Map(p.build.variants.map(v => [v.name, new Set(layersOf(v.tree as BpNode).map(n => n.layer.replace(/ \d+$/, '')))]));
  const base = (l: string) => l.split(' › ').at(-1)!.trim();
  const unswapped = <T,>(o: Record<string, Record<string, T>>) => Object.fromEntries(Object.entries(o).map(([k, ls]) => {
    const bp = bpLayers.get(k); if (!bp) return [k, ls];
    const exp = new Set(Object.keys(ls).map(base));
    const gone = [...exp].filter(l => l !== '(root)' && l !== '' && !bp.has(l)), added = [...bp].filter(l => !exp.has(l) && !p.itemRows.some(b => l === b || l.startsWith(b + '-')));
    return [k, gone.length && added.length ? Object.fromEntries(Object.entries(ls).filter(([l]) => !gone.includes(base(l)))) : ls];
  }));
  const unswappedColors = (o: Record<string, { light: Record<string, unknown>; dark: Record<string, unknown> }>) => Object.fromEntries(Object.entries(o).map(([k, c]) => [k, { ...c, light: unswapped({ [k]: c.light })[k]!, dark: unswapped({ [k]: c.dark })[k]! }]));
  const entries = [...Object.entries(unswappedColors(inSet(ownColors))).map(e => ['colors', e] as const), ...Object.entries(unswapped(inSet(ownLayers(layout)))).map(e => ['layout', e] as const)];
  const expectedOf = (es: typeof entries, part: number) => ({ ...rest, ...(part > 1 ? { part } : {}),
    ...(es.some(e => e[0] === 'colors') ? { colors: Object.fromEntries(es.filter(e => e[0] === 'colors').map(e => e[1])) } : {}),
    ...(es.some(e => e[0] === 'layout') ? { layout: Object.fromEntries(es.filter(e => e[0] === 'layout').map(e => e[1])) } : {}) });
  const audits = split(entries, (es, i) => minify(`return ${auditScript(findSet, expectedOf(es, i + 1))};`), max);
  if (opts.auditOnly) return { build: [], audits, inOne: false };

  // ── the build: every variant in one call when it fits, else in parts ──
  const all = p.build.variants.map(v => ({ name: v.name, ring: v.ring, ...(v.glow ? { glow: v.glow } : {}), tree: slim(v.tree) }));
  const { variants: _v, ...head } = p.build;
  const single = all.length === 1 && all[0]!.name === '';
  const part = (vs: typeof all, i: number, n: number, last: boolean, audit: boolean) => {
    const used = new Set(JSON.stringify(vs).match(/"component":"\w+"/g)?.map(s => s.slice(13, -1)) ?? []);
    const build = { ...head, name: opts.as, variants: vs, uses: head.uses.filter(u => used.has(u)), ...(last ? {} : { properties: [] }), ...(n > 1 ? { part: { i, n, total: all.length, first: all[0]?.name } } : {}) };
    const code = [fill(builderCode, '__BUILD__', JSON.stringify(pack(build)))];
    if (last) code.push(
      // one component with no VARIANT (Modal, Icon, Table) has no variants to lay out in a table
      single ? 'const table = null;' : `const table = await (async () => {\nconst CONFIG = { setId: built.setId, ...${JSON.stringify(p.propstar)} };\n${propstar}\n})();`,
      `const card = await (async () => {\n${docCard}\n})();`,
      ...(audit ? [`const audit = ${auditScript('built.setId', expectedOf(entries, 1))};`] : []),
      `return { ...built, table, card${audit ? ', audit' : ''} };`);
    return minify(code.join('\n'));
  };
  if (all.length <= MAX_VARIANTS) {
    const whole = part(all, 1, 1, true, true);
    if (whole.length <= max) return { build: [whole], audits: [], inOne: true };
    const built = part(all, 1, 1, true, false);
    if (built.length <= max) return { build: [built], audits, inOne: false };
  }
  // the last call only combines, adds the properties, the table and the card (and audits when that fits too)
  const batches = split(all, vs => part(vs, 98, 99, false, false), max, MAX_VARIANTS, false);
  const n = batches.length + 1;
  let at = 0;
  const parts = batches.map((b, i) => { const vs = all.slice(at, at += b.size); return part(vs, i + 1, n, false, false); });
  const withAudit = part([], n, n, true, true);
  return withAudit.length <= max ? { build: [...parts, withAudit], audits: [], inOne: true } : { build: [...parts, part([], n, n, true, false)], audits, inOne: false };
}

/** The fewest consecutive groups of `items` whose script fits in `max` characters. */
function split<T>(items: T[], render: (group: T[], i: number) => string, max: number, most?: number, asText?: true): string[];
function split<T>(items: T[], render: (group: T[], i: number) => string, max: number, most: number, asText: false): { size: number }[];
function split<T>(items: T[], render: (group: T[], i: number) => string, max: number, most = Infinity, asText = true): string[] | { size: number }[] {
  const out: { size: number; code: string }[] = [];
  let from = 0;
  do {
    let lo = 1, hi = Math.min(items.length - from, most), best = 0, code = '';
    if (!items.length) { out.push({ size: 0, code: render([], 0) }); break; }
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, c = render(items.slice(from, from + mid), out.length);
      if (c.length <= max) { best = mid; code = c; lo = mid + 1; } else hi = mid - 1;
    }
    if (!best) throw new Error(`one variant alone takes more than ${max} characters: simplify its layers`);
    out.push({ size: best, code }); from += best;
  } while (from < items.length);
  return asText ? out.map(o => o.code) : out;
}

async function main() {
  const args = process.argv.slice(2);
  const name = args.find(a => !a.startsWith('--') && !['--out', '--as'].includes(args[args.indexOf(a) - 1]!));
  if (!name) { console.error('Usage: pnpm figma:build <Name> [--out file.js] [--as "<Name> (test)"] [--audit] [--json]'); process.exit(1); }
  // --as: build under another page/set name (a trial run beside the real page, never touching it)
  const as = args.includes('--as') ? args[args.indexOf('--as') + 1]! : name;
  let p: ReturnType<typeof plan>;
  try { p = plan(name); } catch (e) { console.error(`❌ ${(e as Error).message}`); process.exit(1); }
  const description = p.docFile ? (await import(p.docFile)).doc?.purpose ?? '' : '';
  const s = scripts(p, { as, name, description, auditOnly: args.includes('--audit') });
  const calls = [...s.build, ...s.audits];

  const v = p.build.variants.length, props = p.build.properties;
  const report = [
    `${name}: ${v} variants · ${p.build.properties.length} properties (${props.map(x => `${x.type} ${x.name} → ${x.layer}`).join(', ') || 'none'})`,
    `Propstar: ${p.propstar.rows.length} rows × ${p.propstar.cols.length} columns · doc card: ${description ? 'purpose from ' + path.relative(root, p.docFile!) : 'NO .doc.ts purpose'}`,
    ...(p.problems.length ? ['', `✗ ${p.problems.length} gap(s) the script can't close — fix the spec or the code first, or close them after the build:`, ...p.problems.map(x => '  ' + x)] : []),
    ...(p.warnings.length ? ['', `⚠ blueprint warnings:`, ...p.warnings.map(x => '  ' + x)] : []),
    ...(p.notes.length ? ['', `ℹ colors with more than one token of the same value (picked by the variant's words — check them):`, ...[...new Set(p.notes)].slice(0, 20).map(x => '  ' + x), ...(p.notes.length > 20 ? [`  … ${p.notes.length - 20} more`] : [])] : []),
  ].join('\n');
  console.error(report);
  // the time this build takes now, against the owner's 5-minute goal, with what to fix first when it doesn't fit
  {
    const { verdict } = await import('./estimate.ts');
    const row = { status: p.problems.length || !p.build.variants.length ? 'gaps' : 'ready', calls: calls.length, gaps: p.problems, findings: [] as string[] };
    console.error('\n' + verdict(row));
  }
  if (args.includes('--json')) { console.log(JSON.stringify({ ...p, calls }, null, 2)); return; }
  if (!args.includes('--audit')) {
    // the same calls on a fake Figma first: what the audit would find, before touching the real file
    const { findings, helixFile, rehearse } = await import('./rehearse.ts');
    try {
      const found = findings((await rehearse(calls, helixFile(p))).audits);
      console.error(found.length ? `\n✗ rehearsal (fake Figma): the audit finds ${found.length} thing(s). Fix them in code or in the spec now, before the call:\n${found.map(x => '  ' + x).join('\n')}` : '\n✓ rehearsal (fake Figma): the audit passes.');
    } catch (e) { console.error(`\n✗ rehearsal (fake Figma): the script fails: ${(e as Error).message}`); }
  }
  if (!has(`.ai/figma-expected/${name}.json`)) console.error(`\n⚠ no .ai/figma-expected/${name}.json: the audit can't compare colors or sizes with code. Run pnpm figma:expected ${name} first.`);
  const what = (i: number) => i >= s.build.length ? 'audit' : [s.build.length > 1 && i < s.build.length - 1 ? 'variants' : s.build.length > 1 ? 'set, properties, table, card' : 'the whole set', s.inOne && i === s.build.length - 1 ? 'and the audit' : ''].filter(Boolean).join(' ');
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
  if (!out && calls.length > 1) { console.error(`\n✗ ${calls.length} calls: give --out <file.js> to write one file per call.`); process.exit(1); }
  if (!out) { process.stdout.write(calls[0]!); return; }
  console.error(`\n→ ${calls.length} use_figma call${calls.length > 1 ? 's, in this order, one at a time' : ''}:`);
  calls.forEach((c, i) => {
    const f = calls.length > 1 ? out.replace(/(\.\w+)?$/, (e: string) => `-${i + 1}${e || '.js'}`) : out;
    fs.writeFileSync(f, c); console.error(`  ${f} (${c.length} characters): ${what(i)}`);
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
