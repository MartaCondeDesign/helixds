/**
 * `pnpm figma:rehearse [--blueprint] [--only A,B] [--check]`: what the Figma builder can draw today, for every component,
 * before anyone opens Figma.
 *
 * Each core component goes through the same steps as `pnpm figma:build`: its spec, its blueprint, the plan (gaps the script
 * can't close) and the rehearsal (the whole script, audit included, on the fake Figma). The answer is one line per component:
 *   ✓ ready       the builder draws it and the audit passes: a build is one call and no fixing
 *   ⚠ gaps        the builder runs but leaves gaps or audit findings: fix the builder or the spec BEFORE the build
 *   ✗ fails       the script throws on the fake Figma
 *   · no blueprint / no spec   the first step is missing (pnpm figma:blueprint, or a spec in expected-styles.ts)
 * Layout components aren't built in Figma (ADR-004 › Layout and Pages are not built in Figma), so they're left out.
 *
 * Why (owner 2026-12-18): Combobox's rebuild spent 11 of its 19 minutes teaching the builder a bordered field and an open
 * Menu, in the middle of the build. Rehearsing every component up front shows that work before a build starts.
 *
 * --blueprint  re-measure every component that has a spec first (Storybook running, ~1 min each); without it, the
 *              blueprints already in .ai/figma-blueprint/ are used
 * --only       just these components (the table keeps the others' last result)
 * --check      exit 1 when the table in components-to-figma.md isn't current (no Storybook needed)
 *
 * Writes .ai/maps/figma-builder-coverage.json and the table between the builder-coverage markers in
 * .ai/skills/components-to-figma.md.
 */
import { spawnSync } from 'node:child_process';
import fs from 'fs';
import path from 'path';
import { SPECS } from './expected-styles.ts';
import { plan, scripts } from './build.ts';
import { findings, helixFile, rehearse } from './rehearse.ts';
import { BUDGET_MIN, blockers, estimate, pace, verdict } from './estimate.ts';

const root = path.resolve(import.meta.dirname, '../..');
const OUT = '.ai/maps/figma-builder-coverage.json';
const SKILL = '.ai/skills/components-to-figma.md';
const START = '<!--helix:builder-coverage-->', END = '<!--/helix:builder-coverage-->';

export type Status = 'ready' | 'gaps' | 'fails' | 'no-blueprint' | 'no-spec';
export type Row = { name: string; status: Status; variants?: number; calls?: number; gaps: string[]; findings: string[]; note?: string; minutes?: number | null; fits?: boolean; blockers?: string[] };

/** The row with its time against the owner's 5-minute goal and, when it doesn't fit, the kinds of gap to fix first (estimate.ts). */
export function withEstimate(r: Row, p = pace()): Row {
  const e = estimate(r, p);
  const bs = e.fits ? [] : blockers([...r.gaps, ...r.findings, ...(r.status.startsWith('no-') && r.note ? [r.note] : [])]).map(b => b.kind);
  return { ...r, minutes: e.minutes, fits: e.fits, ...(bs.length ? { blockers: bs } : {}) };
}

const has = (p: string) => fs.existsSync(path.join(root, p));
const ICON: Record<Status, string> = { ready: '✓', gaps: '⚠', fails: '✗', 'no-blueprint': '·', 'no-spec': '·' };
const LABEL: Record<Status, string> = { ready: 'ready', gaps: 'gaps', fails: 'fails', 'no-blueprint': 'no blueprint', 'no-spec': 'no spec' };

/** The core components, A→Z (Layout isn't built in Figma, ADR-004). */
export function components(): string[] {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'contracts/manifest.json'), 'utf8'));
  return m.components.filter((c: any) => c.category === 'core').map((c: any) => c.name as string)
    .sort((a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

/** One component through spec → blueprint → plan → rehearsal. */
export async function rehearseOne(name: string): Promise<Row> {
  if (!SPECS[name]) return { name, status: 'no-spec', gaps: [], findings: [], note: 'add a spec in scripts/figma/expected-styles.ts' };
  if (!has(`.ai/figma-blueprint/${name}.json`)) return { name, status: 'no-blueprint', gaps: [], findings: [], note: `pnpm figma:blueprint ${name}` };
  try {
    const p = plan(name);
    // nothing to draw: the plan's gaps say why (an axis the spec doesn't render…), and the script would only throw
    if (!p.build.variants.length) return { name, status: 'gaps', variants: 0, calls: 0, gaps: [...new Set(p.problems)], findings: [] };
    const description = p.docFile ? (await import(p.docFile)).doc?.purpose ?? '' : '';
    const s = scripts(p, { as: name, name, description }), calls = [...s.build, ...s.audits];
    const found = findings((await rehearse(calls, helixFile(p))).audits);
    const gaps = [...new Set(p.problems)];
    const note = has(`.ai/figma-expected/${name}.json`) ? undefined : `no figma-expected: the audit can't compare colors or sizes (pnpm figma:expected ${name})`;
    return { name, status: gaps.length || found.length ? 'gaps' : 'ready', variants: p.build.variants.length, calls: calls.length, gaps, findings: [...new Set(found)], note };
  } catch (e) {
    return { name, status: 'fails', gaps: [], findings: [], note: (e as Error).message.split('\n')[0] };
  }
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const short = (s: string, n = 140) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The table for components-to-figma.md: what the builder can't do yet, per component. */
export function table(rows: Row[]): string {
  const count = (s: Status) => rows.filter(r => r.status === s).length;
  const lines = [
    START,
    `_Generated by \`pnpm figma:rehearse\`. Do not edit by hand. ${count('ready')} ready · ${count('gaps')} with gaps · ${count('fails')} fail · ${count('no-blueprint')} without blueprint · ${count('no-spec')} without spec._`,
    '',
    `| Component | Builder | Variants · calls | Time (goal ${BUDGET_MIN} min) | What to fix before building |`,
    '|---|---|---|---|---|',
    ...rows.map(r => {
      // the same gap in every variant ("size=s: the blueprint has no src.", "size=m: …") is one line
      const todo = [...new Set([...r.gaps.map(g => 'gap: ' + g.replace(/^[^:]*=[^:]*: /, '').replace(/^: /, '')), ...r.findings.map(f => 'audit ' + f)])];
      const what = r.status === 'ready' ? '' : todo.length ? todo.slice(0, 3).map(t => short(cell(t))).join('<br>') + (todo.length > 3 ? `<br>… ${todo.length - 3} more (${OUT})` : '') : cell(r.note ?? '');
      const time = r.minutes == null ? '' : `${r.fits ? '✓' : '✗'} ≈ ${r.minutes} min${r.blockers?.length ? ` (${r.blockers.join(', ')})` : ''}`;
      return `| ${r.name} | ${ICON[r.status]} ${LABEL[r.status]} | ${r.variants != null ? `${r.variants} · ${r.calls}` : ''} | ${time} | ${what} |`;
    }),
    END,
  ];
  return lines.join('\n');
}

export function writeSkill(rows: Row[], check = false): boolean {
  const file = path.join(root, SKILL);
  const text = fs.readFileSync(file, 'utf8');
  const i = text.indexOf(START), j = text.indexOf(END);
  if (i < 0 || j < 0) throw new Error(`${SKILL} has no ${START} … ${END} block`);
  const next = text.slice(0, i) + table(rows) + text.slice(j + END.length);
  if (check) return next === text;
  fs.writeFileSync(file, next);
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1]!.split(',') : null;
  const old: Row[] = has(OUT) ? JSON.parse(fs.readFileSync(path.join(root, OUT), 'utf8')).components : [];
  if (args.includes('--check')) {
    if (!old.length) { console.error(`❌ ${OUT} is missing: run pnpm figma:rehearse`); process.exit(1); }
    if (!writeSkill(old, true)) { console.error(`❌ the builder table in ${SKILL} isn't current: run pnpm figma:rehearse`); process.exit(1); }
    console.log(`✅ figma:rehearse — ${SKILL} matches ${OUT}`); return;
  }
  const names = components().filter(n => !only || only.includes(n));
  const speed = pace();
  const rows = new Map(old.map(r => [r.name, withEstimate(r, speed)]));
  for (const name of names) {
    if (args.includes('--blueprint') && SPECS[name]) {
      process.stderr.write(`… blueprint ${name}\n`);
      const r = spawnSync('pnpm', ['-s', 'figma:blueprint', name], { cwd: root, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' });
      if (r.status !== 0) process.stderr.write(`  ✗ blueprint ${name}: ${(r.stderr ?? '').trim().split('\n').pop()}\n`);
    }
    const row = withEstimate(await rehearseOne(name), speed);
    rows.set(name, row);
    console.log(`${ICON[row.status]} ${name.padEnd(22)} ${LABEL[row.status]}${row.gaps.length + row.findings.length ? ` · ${row.gaps.length} gap(s), ${row.findings.length} audit finding(s)` : ''}${row.status !== 'ready' && row.note ? ` · ${row.note}` : ''}`);
    if (only) console.log('  ' + verdict(row, speed).replace(/\n/g, '\n  '));
  }
  const all = components().map(n => rows.get(n)).filter((r): r is Row => !!r);
  fs.writeFileSync(path.join(root, OUT), JSON.stringify({ $comment: 'Generated by pnpm figma:rehearse: what the Figma builder can draw, per component. Do not edit.', components: all }, null, 2) + '\n');
  writeSkill(all);
  const n = (s: Status) => all.filter(r => r.status === s).length;
  const fit = all.filter(r => r.fits).length;
  console.log(`\n${fit} of ${all.length} fit the ${BUDGET_MIN}-minute goal today. Before a build, read its row: \`pnpm figma:rehearse --only <Name>\` says what to fix first, by kind.`);
  console.log(`${n('ready')} ready · ${n('gaps')} with gaps · ${n('fails')} fail · ${n('no-blueprint')} without blueprint · ${n('no-spec')} without spec → ${OUT}, ${SKILL}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
