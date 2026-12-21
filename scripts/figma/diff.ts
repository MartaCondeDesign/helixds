/**
 * `pnpm figma:diff` — what changed in Figma between two property snapshots (.ai/figma-props.json), and what each
 * change does (Spectacular's "premerge check", applied to Helix's own snapshot and contracts).
 *
 * figma-map.md says where Figma stands today; this says what a Figma edit just changed. Every change gets two grades:
 *
 *   grade     what it does to designers' instances in other files
 *             major  breaks them: a component or property removed or renamed, a property's type changed, a variant
 *                    value removed, or a component recreated (new node id: library links break)
 *             minor  adds: a new component, property or variant value
 *             patch  only the order of the values changed
 *   contract  where it moves Figma against the contract (the Figma property figma-map.json says each prop must be)
 *             closer   Figma now matches the contract where it didn't
 *             away     Figma matched the contract and doesn't any more, or a contract property is gone
 *             still-ok / still-off  it matched (or didn't) before and still does (or doesn't)
 *             outside  the property isn't in the contract: `state` (Figma-only, ADR-004) or a component with no
 *                      contract of its own (a subcomponent such as MenuItem)
 *
 * The contract side is always today's contract (figma-map.json as it is now), whatever --base says.
 *
 * Run:
 *   pnpm figma:diff                      HEAD's snapshot → the working tree's (what `pnpm figma:snapshot` just wrote)
 *   pnpm figma:diff --staged             HEAD → the index (pre-commit: warns, never blocks)
 *   pnpm figma:diff --base <ref>         <ref> → the working tree, e.g. --base origin/main for a whole branch
 *   pnpm figma:diff --file <read.json>   the working tree → a fresh read from scripts/figma/read-props.js, BEFORE
 *                                        writing it: only the components the file holds are compared, so a read
 *                                        with a NAMES filter never reports the others as removed
 *   --json  the changes as JSON · --quiet  print nothing when nothing changed
 *   --strict  exit 1 when any change moves Figma away from the contract (otherwise it only reports: exit 0)
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const root = path.resolve(import.meta.dirname, '../..');
const SNAPSHOT = '.ai/figma-props.json';
const MAP = '.ai/maps/figma-map.json';
/** The one Figma-only property every component may have (ADR-004 › Figma properties = code props). */
const FIGMA_ONLY = new Set(['state']);

export type FigmaProp = { name: string; type: string; values?: string[] };
export type SnapshotComponent = { nodeId?: string; type?: string; page?: string; properties: FigmaProp[] };
export type Snapshot = Record<string, SnapshotComponent>;
/** Per component, the Figma properties its contract says it must have (figma-map.json's `figma` rows). */
export type Expected = Record<string, FigmaProp[]>;

export type Grade = 'major' | 'minor' | 'patch';
export type ContractEffect = 'closer' | 'away' | 'still-ok' | 'still-off' | 'outside';
export type FigmaChange = {
  component: string;
  /** The property, or null for the component itself. */
  property: string | null;
  kind:
    | 'component-added' | 'component-removed' | 'component-recreated'
    | 'property-added' | 'property-removed' | 'property-renamed' | 'type-changed'
    | 'values-added' | 'values-removed' | 'values-reordered';
  detail: string;
  grade: Grade;
  contract: ContractEffect;
};

export function loadExpected(map = JSON.parse(fs.readFileSync(path.join(root, MAP), 'utf-8'))): Expected {
  const out: Expected = {};
  for (const [name, props] of Object.entries<Record<string, { figma: FigmaProp[] | null }>>(map.components)) {
    out[name] = Object.values(props).flatMap(p => p.figma ?? []);
  }
  return out;
}

const same = (a: FigmaProp | undefined, b: FigmaProp | undefined) =>
  !!a && !!b && a.type === b.type && JSON.stringify(a.values ?? null) === JSON.stringify(b.values ?? null);
/** Matches what the contract asks, ignoring value order (figma-map.md checks order on its own). */
const matches = (actual: FigmaProp | undefined, want: FigmaProp | undefined) =>
  !!actual && !!want && actual.type === want.type &&
  JSON.stringify([...(actual.values ?? [])].sort()) === JSON.stringify([...(want.values ?? [])].sort());

function effect(component: string, name: string, before: FigmaProp | undefined, after: FigmaProp | undefined, expected: Expected): ContractEffect {
  const want = expected[component]?.find(p => p.name === name);
  if (!want || FIGMA_ONLY.has(name)) return 'outside';
  const was = matches(before, want), now = matches(after, want);
  if (!was && now) return 'closer';
  if (was && !now) return 'away';
  return now ? 'still-ok' : 'still-off';
}

const list = (v: string[]) => v.map(x => `\`${x}\``).join(', ');

export function diffSnapshots(before: Snapshot, after: Snapshot, expected: Expected, opts: { only?: string[] } = {}): FigmaChange[] {
  const changes: FigmaChange[] = [];
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(n => !opts.only || opts.only.includes(n))
    .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  for (const component of names) {
    const b = before[component], a = after[component];
    const outsideAll: ContractEffect = expected[component] ? 'away' : 'outside';
    if (!b) {
      const want = expected[component];
      const missing = want?.filter(w => !matches(a!.properties.find(p => p.name === w.name), w)) ?? [];
      const n = a!.properties.length;
      changes.push({
        component, property: null, kind: 'component-added',
        detail: `new in Figma (${n} propert${n === 1 ? 'y' : 'ies'})${missing.length ? `; differs from the contract on ${list(missing.map(m => m.name))}` : ''}`,
        grade: 'minor', contract: !want ? 'outside' : missing.length ? 'still-off' : 'closer',
      });
      continue;
    }
    if (!a) { changes.push({ component, property: null, kind: 'component-removed', detail: 'no longer in Figma', grade: 'major', contract: outsideAll }); continue; }
    if (b.nodeId && a.nodeId && b.nodeId !== a.nodeId) {
      changes.push({ component, property: null, kind: 'component-recreated', detail: `node ${b.nodeId} → ${a.nodeId}: instances in other files lose their link to the library`, grade: 'major', contract: 'outside' });
    }
    const bp = new Map(b.properties.map(p => [p.name, p])), ap = new Map(a.properties.map(p => [p.name, p]));
    const removed = [...bp.keys()].filter(n => !ap.has(n)), added = [...ap.keys()].filter(n => !bp.has(n));
    // A property removed and one added with the same type and values: a rename, reported once.
    for (const old of [...removed]) {
      const to = added.find(n => same(bp.get(old), ap.get(n)));
      if (!to) continue;
      removed.splice(removed.indexOf(old), 1); added.splice(added.indexOf(to), 1);
      const want = expected[component];
      const contract: ContractEffect = !want ? 'outside'
        : want.some(p => p.name === to) && !want.some(p => p.name === old) ? 'closer'
        : want.some(p => p.name === old) ? 'away' : 'outside';
      changes.push({ component, property: to, kind: 'property-renamed', detail: `\`${old}\` → \`${to}\``, grade: 'major', contract });
    }
    for (const n of removed) changes.push({ component, property: n, kind: 'property-removed', detail: `${bp.get(n)!.type} removed`, grade: 'major', contract: effect(component, n, bp.get(n), undefined, expected) });
    for (const n of added) changes.push({ component, property: n, kind: 'property-added', detail: `${ap.get(n)!.type} added${ap.get(n)!.values ? ` (${list(ap.get(n)!.values!)})` : ''}`, grade: 'minor', contract: effect(component, n, undefined, ap.get(n), expected) });
    for (const [n, was] of bp) {
      const now = ap.get(n);
      if (!now || same(was, now)) continue;
      const contract = effect(component, n, was, now, expected);
      if (was.type !== now.type) { changes.push({ component, property: n, kind: 'type-changed', detail: `${was.type} → ${now.type}`, grade: 'major', contract }); continue; }
      const wv = was.values ?? [], nv = now.values ?? [];
      const gone = wv.filter(v => !nv.includes(v)), extra = nv.filter(v => !wv.includes(v));
      if (gone.length) changes.push({ component, property: n, kind: 'values-removed', detail: `values removed: ${list(gone)}`, grade: 'major', contract });
      if (extra.length) changes.push({ component, property: n, kind: 'values-added', detail: `values added: ${list(extra)}`, grade: 'minor', contract });
      if (!gone.length && !extra.length) changes.push({ component, property: n, kind: 'values-reordered', detail: `order ${list(wv)} → ${list(nv)}`, grade: 'patch', contract });
    }
  }
  return changes;
}

const GRADE: Record<Grade, string> = { major: '🔴 major', minor: '🟢 minor', patch: '⚪ patch' };
const CONTRACT: Record<ContractEffect, string> = {
  closer: '✓ now matches the contract', away: '✗ no longer matches the contract',
  'still-ok': '✓ still matches the contract', 'still-off': '⚠ still differs from the contract', outside: '— not in the contract',
};

export function formatChanges(changes: FigmaChange[], label: string): string {
  if (!changes.length) return `figma:diff (${label}): no Figma property changed.`;
  const count = (g: Grade) => changes.filter(c => c.grade === g).length;
  const away = changes.filter(c => c.contract === 'away').length;
  const out = [`figma:diff (${label}): ${changes.length} change${changes.length === 1 ? '' : 's'} · ${count('major')} major · ${count('minor')} minor · ${count('patch')} patch · ${away} away from the contract`];
  let last = '';
  for (const c of changes) {
    if (c.component !== last) { out.push(`  ${c.component}`); last = c.component; }
    out.push(`    ${GRADE[c.grade]}  ${c.property ? `\`${c.property}\` ` : ''}${c.detail}  ${CONTRACT[c.contract]}`);
  }
  if (away) out.push('  ✗ rows: Figma no longer says what the contract says. Fix Figma, or ask the owner to change the contract (CLAUDE.md › Governance 2-3).');
  if (count('major')) out.push('  🔴 rows break instances in files that use the library: say so when the change is published.');
  return out.join('\n');
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const git = (cmd: string) => execSync(`git ${cmd}`, { cwd: root, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
const parse = (text: string | null): Snapshot => {
  if (!text) return {};
  const raw = JSON.parse(text);
  return raw.components ?? raw;
};
const at = (rev: string) => { try { return git(`show ${rev}:${SNAPSHOT}`); } catch { return null; } };
const now = () => { const p = path.join(root, SNAPSHOT); return fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : null; };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = (f: string) => args.includes(f);
  const value = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
  let before: Snapshot, after: Snapshot, label: string, only: string[] | undefined;
  const file = value('--file');
  if (file) {
    before = parse(now());
    after = parse(fs.readFileSync(path.resolve(file), 'utf-8'));
    only = Object.keys(after);
    label = `${SNAPSHOT} → ${file}`;
  } else if (flag('--staged')) {
    before = parse(at('HEAD')); after = parse(at('')); label = 'HEAD → staged';
  } else {
    const base = value('--base') ?? 'HEAD';
    before = parse(at(base)); after = parse(now()); label = `${base} → working tree`;
  }
  const changes = diffSnapshots(before, after, loadExpected(), { only });
  if (!(flag('--quiet') && !changes.length)) console.log(flag('--json') ? JSON.stringify(changes, null, 2) : formatChanges(changes, label));
  if (flag('--strict') && changes.some(c => c.contract === 'away')) process.exit(1);
}
