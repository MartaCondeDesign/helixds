/**
 * The Figma specs (scripts/figma/expected-styles.ts → SPECS) against what Figma draws (.ai/maps/figma-map.json, built from
 * the contracts). A spec tells pnpm figma:blueprint which story to open, which variants to walk and which parts to measure:
 * a VARIANT the spec doesn't walk, or a value it skips, leaves the builder with nothing to draw for it (Avatar's `src.`,
 * Tooltip's `placement`: the gaps pnpm figma:rehearse found on 2026-12-18).
 *
 *   pnpm figma:spec --check        every spec's axes are its component's Figma VARIANTs (state aside), with every value.
 *                                  A list-count VARIANT (RadioGroup's options) is not a spec axis: code is measured once, with
 *                                  the story's rows, and pnpm figma:build draws every count from it (listed apart). Known gaps are in KNOWN below, each with its reason: the check fails on a new one
 *                                  and on a known one that is fixed (take it off). Runs in pre-commit.
 *   pnpm figma:spec <Name>         prints a new spec from the contract and figma-map, to paste into SPECS: the story, every
 *                                  VARIANT as an axis, the contract's Figma states, args from each axis, blueprintArgs that
 *                                  render every optional part (BOOLEAN / TEXT / INSTANCE_SWAP), the parts from the anatomy.
 *                                  Check the story id and the parts' fill/stroke/text marks, then run pnpm figma:rehearse --only.
 */
import fs from 'fs';
import path from 'path';
import { SPECS } from './expected-styles.ts';

const root = path.resolve(import.meta.dirname, '../..');
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
type FigmaProp = { name: string; type: string; values?: string[] };
type MapEntry = { figma: FigmaProp[] | null; rule?: string };

/** Spec gaps known on 2026-12-18, why each is still open. Fix one → take it off (the check says so). */
/** Spec gaps still open, each with why. Empty since 2026-12-18 (the 10 found that day were closed): keep it that way. */
export const KNOWN: Record<string, string> = {};

/** Core components with no spec yet (2026-12-18). A NEW component isn't in this list: it needs a spec before its commit
 *  (pnpm figma:spec <Name>). Give one of these its spec → take it off. */
export const NO_SPEC_YET = ['Chart', 'ChipGroup', 'DatePicker', 'DateRangePicker', 'Icon', 'Table', 'Tabs'];

/** What figma-map says each component draws: VARIANT name → values and rule, `state` aside. */
function variantsOf(name: string): Record<string, { values: string[]; rule?: string }> | null {
  const m: Record<string, MapEntry> | undefined = read('.ai/maps/figma-map.json').components[name];
  if (!m) return null;
  const out: Record<string, { values: string[]; rule?: string }> = {};
  for (const p of Object.values(m)) for (const f of p.figma ?? []) if (f.type === 'VARIANT' && f.name !== 'state') out[f.name] = { values: f.values ?? [], rule: p.rule };
  return out;
}

/** Every spec gap, and the list-count axes (measured once, drawn at every count by the builder). */
export function check() {
  const gaps: string[] = [], builder: string[] = [];
  for (const [name, spec] of Object.entries(SPECS)) {
    const fv = variantsOf(name);
    if (!fv) continue; // a child set (MenuItem, TabsItem…) is drawn inside its parent's page: figma-map lists the parent
    for (const [axis, { values, rule }] of Object.entries(fv)) {
      if (!(axis in spec.axes)) { (rule === 'list-count' || /^\d+$/.test(values[0] ?? '') ? builder : gaps).push(`${name}: no axis ${axis}`); continue; }
      // an overlay closed draws only its trigger: nothing of its own to measure
      const skipped = values.filter(v => !spec.axes[axis]!.includes(v) && !(axis === 'expanded' && v === 'false'));
      if (skipped.length) gaps.push(`${name}: ${axis} skips ${skipped.join(', ')}`);
    }
  }
  // every core component has a spec (the ones listed in NO_SPEC_YET aside): a new component gets one before its commit
  const core: string[] = read('contracts/manifest.json').components.filter((c: { category: string }) => c.category === 'core').map((c: { name: string }) => c.name);
  const noSpec = core.filter(n => !SPECS[n] && !NO_SPEC_YET.includes(n));
  const specced = NO_SPEC_YET.filter(n => SPECS[n]);
  return { gaps, builder, noSpec, specced };
}

const pascalToKebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** A new spec, from the contract and figma-map. */
export function scaffold(name: string): string {
  if (SPECS[name]) throw new Error(`${name} already has a spec in scripts/figma/expected-styles.ts`);
  const fv = variantsOf(name);
  if (!fv) throw new Error(`${name} is not in .ai/maps/figma-map.json: run pnpm docs:figma-map`);
  const contract = read(`contracts/components/${name}.json`);
  const map: Record<string, MapEntry> = read('.ai/maps/figma-map.json').components[name];
  const states: string[] = contract.figma?.states ?? ['default'];
  const parts: string[] = (contract.anatomy ?? []).map((a: { part: string }) => a.part);
  const prefix = pascalToKebab(name);
  const rootPart = parts.find(p => p === `${prefix}-root`) ?? parts[0] ?? prefix;
  const propOf = (figmaName: string) => Object.entries(map).find(([, e]) => (e.figma ?? []).some(f => f.name === figmaName))?.[0] ?? figmaName.replace(/\.$/, '');
  const axes = Object.fromEntries(Object.entries(fv).map(([a, { values }]) => [a, values]));
  const key = (k: string) => /^[a-zA-Z_]\w*$/.test(k) ? k : `'${k}'`;
  const at = (a: string) => /^[a-zA-Z_]\w*$/.test(a) ? `v.${a}` : `v['${a}']`;
  // a list-count axis (options: 2…7) is how many items a list prop gets: no axis and no arg, the story's rows are measured
  // once and pnpm figma:build draws every count from them
  const listCount = (values: string[]) => values.every(x => /^\d+$/.test(x));
  const arg = (a: string, values: string[]) => {
    const prop = propOf(a);
    if (values.join() === 'false,true') return `${key(prop)}: ${at(a)} === 'true'`;
    return `${key(prop)}: ${at(a)}!`;
  };
  // every optional part on: a BOOLEAN shows it, a TEXT gives it words, an INSTANCE_SWAP an icon
  const show: string[] = [];
  for (const [prop, e] of Object.entries(map)) for (const f of e.figma ?? []) {
    if (f.type === 'TEXT') show.push(`${key(prop)}: '${prop[0]!.toUpperCase() + prop.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase()}'`);
    else if (f.type === 'INSTANCE_SWAP') show.push(`${key(prop)}: 'Plus'`);
    else if (f.type === 'BOOLEAN' && !f.name.endsWith('.')) show.push(`${key(prop)}: true`);
  }
  const story = `components-${name.toLowerCase()}--default`;
  return [
    `  ${name}: {`,
    `    story: '${story}', // TODO check: the story that renders ONE ${name} from its args`,
    `    axes: { ${Object.entries(axes).filter(([, vs]) => !listCount(vs)).map(([a, vs]) => `${key(a)}: [${vs.map(x => `'${x}'`).join(', ')}]`).join(', ')} },`,
    ...Object.entries(fv).filter(([, { values }]) => listCount(values)).map(([a]) => `    // ${a} is a list-count axis: measured once from the story's rows, drawn at every count by pnpm figma:build`),
    `    states: [${states.map(x => `'${x}'`).join(', ')}],`,
    `    args: v => ({ ${Object.entries(fv).filter(([, { values }]) => !listCount(values)).map(([a, { values }]) => arg(a, values)).join(', ')} }),`,
    `    parts: { // TODO mark each part fill / stroke / text as code paints it`,
    ...parts.map(p => `      '${p === rootPart ? '(root)' : p}': { part: '${p}' },`),
    `    },`,
    `    target: '${rootPart}', // TODO the part that takes hover / focus`,
    ...(show.length ? [`    blueprintArgs: { ${show.join(', ')} },`] : []),
    `  },`,
  ].join('\n');
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--check') {
    const { gaps, builder, noSpec, specced } = check();
    const unknown = gaps.filter(g => !(g in KNOWN));
    const fixed = Object.keys(KNOWN).filter(k => !gaps.includes(k));
    if (unknown.length) console.error(`❌ figma:spec — a spec doesn't walk what Figma draws (scripts/figma/expected-styles.ts):\n${unknown.map(g => '  ' + g).join('\n')}\n  Add the axis or the values to the spec, so pnpm figma:blueprint measures them.`);
    if (fixed.length) console.error(`❌ figma:spec — fixed, take it off KNOWN in scripts/figma/spec.ts:\n${fixed.map(g => '  ' + g).join('\n')}`);
    if (noSpec.length) console.error(`❌ figma:spec — no Figma spec for ${noSpec.join(', ')}: run pnpm figma:spec <Name>, paste it into scripts/figma/expected-styles.ts and fill its TODOs (a component isn't done until Figma can be built from its Default story)`);
    if (specced.length) console.error(`❌ figma:spec — ${specced.join(', ')} has a spec now: take it off NO_SPEC_YET in scripts/figma/spec.ts`);
    if (unknown.length || fixed.length || noSpec.length || specced.length) process.exit(1);
    console.log(`✅ figma:spec — every spec walks its Figma VARIANTs (${gaps.length} known gaps, ${builder.length} list-count axes drawn from one measurement: ${builder.join('; ')})`);
    return;
  }
  const name = args[0];
  if (!name) { console.error('Usage: pnpm figma:spec <Name> | --check'); process.exit(1); }
  try { console.log(scaffold(name)); } catch (e) { console.error(`❌ ${(e as Error).message}`); process.exit(1); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
