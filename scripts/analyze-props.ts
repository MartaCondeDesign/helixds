/**
 * pnpm analyze:props [--check]
 *
 * The prop API surface across the whole catalogue, read from every contract (contracts/components/{Name}.json
 * → props): each distinct prop name, how many components carry it, the kind of value it takes, and where the
 * catalogue disagrees with itself (owner 2026-12-20, idea from Spectacular's `analyze props`):
 *   - type discordance: one name takes two kinds of value (size as an enum in 8 components, a number in 2);
 *   - enum discordance: one name, one kind, two or more different value sets (size: s/m/l, xs/s, s/m).
 * Each contract is right on its own; only the catalogue as a whole shows these. Prop Consistency (the share of
 * shared names that agree) is one of the % metrics the Health Score averages (owner 2026-12-20).
 *
 * Writes .ai/maps/props-analysis.json (generated, never hand-edited), shown in Storybook's Metrics › Props.
 * Runs in pre-commit; CI runs `--check`, which fails when the file is stale.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const OUT = path.join(root, '.ai/maps/props-analysis.json');

export const KINDS = ['enum', 'string', 'boolean', 'slot', 'number', 'icon', 'function', 'object'] as const;
export type Kind = typeof KINDS[number];

interface ContractProp { name: string; type?: string; default?: unknown }
interface Use { component: string; kind: Kind; type: string; values?: string[] }

/** Splits a TypeScript union on its top-level `|` only (not inside parentheses, brackets or braces). */
function topLevelUnion(type: string): string[] {
  const parts: string[] = [];
  let depth = 0, current = '';
  for (const ch of type) {
    if ('([{<'.includes(ch)) depth++;
    if (')]}>'.includes(ch)) depth--;
    if (ch === '|' && depth === 0) { parts.push(current.trim()); current = ''; continue; }
    current += ch;
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

/** The kind of value a prop takes, read from its contract type. `undefined` and `null` don't count. */
export function classify(type: string): { kind: Kind; values?: string[] } {
  const parts = topLevelUnion(type).filter(p => p !== 'undefined' && p !== 'null');
  const t = parts.join(' | ');
  if (parts.length && parts.every(p => /^'[^']*'$/.test(p))) return { kind: 'enum', values: parts.map(p => p.slice(1, -1)) };
  if (parts.length && parts.every(p => /^-?\d+(\.\d+)?$/.test(p))) return { kind: 'number', values: parts };
  if (t === 'boolean') return { kind: 'boolean' };
  if (t === 'string') return { kind: 'string' };
  if (t === 'number') return { kind: 'number' };
  if (/^React\.(ReactNode|ReactElement)/.test(t)) return { kind: 'slot' };
  if (/^(TablerIcon|HelixIconComponent)$/.test(t)) return { kind: 'icon' };
  if (/\[\]$|^Array</.test(t)) return { kind: 'object' };
  if (/=>|EventHandler/.test(t)) return { kind: 'function' };
  return { kind: 'object' };
}

/** Value sets of one prop: one per distinct set, biggest first, named Set A, Set B… */
function valueSets(uses: Use[]) {
  const sets = new Map<string, { values: string[]; components: string[] }>();
  for (const u of uses) {
    if (!u.values) continue;
    const key = u.values.join('|');
    const set = sets.get(key) ?? { values: u.values, components: [] };
    set.components.push(u.component);
    sets.set(key, set);
  }
  return [...sets.values()].sort((a, b) => b.components.length - a.components.length || b.values.length - a.values.length)
    .map((s, i) => ({ name: `Set ${String.fromCharCode(65 + i)}`, ...s }));
}

export function build() {
  const dir = path.join(root, 'contracts/components');
  const byName = new Map<string, Use[]>();
  const components: { name: string; props: { name: string; kind: Kind; type: string; values?: string[] }[] }[] = [];
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const contract = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { name: string; props?: ContractProp[] };
    const props = (contract.props ?? []).map(p => {
      const type = (p.type ?? '').trim();
      return { name: p.name, type, ...classify(type) };
    });
    components.push({ name: contract.name, props });
    for (const p of props) {
      const list = byName.get(p.name) ?? [];
      list.push({ component: contract.name, kind: p.kind, type: p.type, ...(p.values ? { values: p.values } : {}) });
      byName.set(p.name, list);
    }
  }

  const names = [...byName.entries()].map(([name, uses]) => {
    const kinds = KINDS.filter(k => uses.some(u => u.kind === k));
    const byKind = kinds.map(kind => ({ kind, components: uses.filter(u => u.kind === kind).map(u => u.component) }));
    // Enum discordance, per kind that carries values (a string enum, a number union).
    const enumDiscordance = (['enum', 'number'] as const).map(kind => {
      const sets = valueSets(uses.filter(u => u.kind === kind));
      if (sets.length < 2) return null;
      const all = [...new Set(sets.flatMap(s => s.values))];
      // Rows: values in every set first (they're bold on the page), then by how many sets carry them.
      const inSets = (v: string) => sets.filter(s => s.values.includes(v)).length;
      const values = all.sort((a, b) => inSets(b) - inSets(a)).map(value => ({ value, inEvery: inSets(value) === sets.length, sets: sets.filter(s => s.values.includes(value)).map(s => s.name) }));
      return { kind, sets, values };
    }).filter(Boolean);
    return {
      name,
      count: uses.length,
      kinds,
      typeDiscordance: kinds.length > 1 ? byKind : null,
      enumDiscordance,
      uses,
    };
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const kindCounts = Object.fromEntries(KINDS.map(k => [k, components.reduce((n, c) => n + c.props.filter(p => p.kind === k).length, 0)]));
  const booleans = components.flatMap(c => c.props.filter(p => p.kind === 'boolean').map(p => ({ component: c.name, name: p.name })));
  const prefixed = [...new Set(booleans.filter(b => /^(is|has|can|should)[A-Z]/.test(b.name)).map(b => b.name))].sort();

  // Prop Consistency (owner 2026-12-20: counts in the Health Score from day one): of the prop names two or more
  // components share, the share that agree (one kind of value and, for an enum, one value set).
  const shared = names.filter(n => n.count >= 2);
  const consistent = shared.filter(n => !n.typeDiscordance && !n.enumDiscordance.length);
  return {
    $comment: 'Generated by `pnpm analyze:props` from contracts/components/*.json (props). Do not hand-edit.',
    summary: {
      components: components.length,
      props: components.reduce((n, c) => n + c.props.length, 0),
      names: names.length,
      kinds: kindCounts,
      typeDiscordance: names.filter(n => n.typeDiscordance).length,
      enumDiscordance: names.filter(n => n.enumDiscordance.length).length,
      booleans: booleans.length,
      booleanPrefixed: prefixed,
    },
    consistency: {
      shared: shared.length,
      consistent: consistent.length,
      score: shared.length ? Math.round((consistent.length / shared.length) * 100) : null,
      discordant: shared.filter(n => n.typeDiscordance || n.enumDiscordance.length).map(n => n.name),
    },
    names,
    components: components.map(c => ({
      name: c.name,
      count: c.props.length,
      props: c.props.map(p => {
        const n = names.find(x => x.name === p.name)!;
        return { ...p, sharedWith: n.count - 1, typeDiscordance: !!n.typeDiscordance, enumDiscordance: n.enumDiscordance.length > 0 };
      }),
    })),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const next = JSON.stringify(build(), null, 2) + '\n';
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (current !== next) { console.error('✗ .ai/maps/props-analysis.json is stale: run `pnpm analyze:props`.'); process.exit(1); }
    console.log('✓ props-analysis.json is current');
  } else {
    fs.writeFileSync(OUT, next);
    const s = JSON.parse(next).summary;
    console.log(`Props analysis: ${s.names} names over ${s.components} components, ${s.typeDiscordance} type and ${s.enumDiscordance} enum discordances → .ai/maps/props-analysis.json`);
  }
}
