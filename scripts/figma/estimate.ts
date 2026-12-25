/**
 * How long a Figma build will take, said before it starts — for any component, from what the builder found and from the
 * builds recorded in quality/agent-speed.json (pnpm eval:speed). No number here is typed by hand.
 *
 * Owner's goal (2026-12-25): a component in Figma in under 5 minutes, whatever the component. So the answer is never about
 * one component: every gap the plan or the rehearsal finds falls into a KIND that names the generic fix (the spec, the
 * contract, a child set first…), the same for every component that hits it, and the time is
 *   ready  → the builder's calls × the agent's seconds per Figma call (recorded builds)
 *   gaps   → the median of the builds done by hand (recorded builds): what skipping the builder costs, until the gaps are fixed
 * Used by pnpm figma:rehearse (one line per component, and the table in components-to-figma.md) and pnpm figma:build
 * (its first line, before the script).
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
/** The owner's goal for one component in Figma (2026-12-25). */
export const BUDGET_MIN = 5;

type Build = { phase: string; activeSec: number | null; figmaCalls: number | null };
/** Seconds of agent time per Figma call, and the median Figma build done call by call, from the recorded builds. */
export function pace(file = path.join(root, 'quality/agent-speed.json')) {
  const builds: Build[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).builds ?? [] : [];
  const figma = builds.filter(b => b.phase === 'figma' && b.activeSec && b.figmaCalls);
  if (!figma.length) return null;
  const secPerCall = figma.reduce((s, b) => s + b.activeSec!, 0) / figma.reduce((s, b) => s + b.figmaCalls!, 0);
  const mins = figma.map(b => b.activeSec! / 60).sort((a, b) => a - b);
  const handMin = mins.length % 2 ? mins[(mins.length - 1) / 2]! : (mins[mins.length / 2 - 1]! + mins[mins.length / 2]!) / 2;
  return { secPerCall, handMin, builds: figma.length };
}

/** Every gap, whatever the component, is one of these: what to fix, and where, before the build. */
export const KINDS = [
  { kind: 'spec', test: /^no spec|add a spec/, fix: 'write its spec: pnpm figma:spec <Name>, paste it into scripts/figma/expected-styles.ts' },
  { kind: 'blueprint', test: /^no blueprint|pnpm figma:blueprint/, fix: 'measure it: pnpm figma:blueprint <Name> (Storybook running)' },
  { kind: 'child', test: /isn't in Figma yet|has no component in this file/, fix: 'build the component it holds first (the plan names it)' },
  { kind: 'item', test: /no item component|no repeated rows/, fix: "a list: name its item in the contract's figma.childProps, and let the story render two rows or more" },
  { kind: 'axis', test: /the blueprint has no|skips|no axis/, fix: "add the axis or its values to the spec's axes and args" },
  { kind: 'part', test: /no layer .* in the blueprint|toggles no layer|layer missing/, fix: "render the part in the spec's args or blueprintArgs (or name it in layerFor)" },
  { kind: 'token', test: /comes from no|Text Style|fontSize|lineHeight|fontWeight|literal|no Theme variable|no Figma variable/, fix: 'a value with no token in code: fix the CSS (the owner picks the token)' },
  { kind: 'layout', test: /outside its parent|layout:|spacers:|names:/, fix: 'a layout the builder draws wrong: fix the builder (scripts/figma/build.ts) or the spec' },
  { kind: 'other', test: /./, fix: 'read the gap: builder, spec or code' },
] as const;
export type Kind = (typeof KINDS)[number]['kind'];

/** The gaps and audit findings, by kind, each kind once with how many it covers. */
export function blockers(lines: string[]): { kind: Kind; n: number; fix: string }[] {
  const by = new Map<Kind, number>();
  for (const l of lines) { if (/^no variant to build$/.test(l)) continue; // what the others cause, not a gap of its own
    const k = KINDS.find(x => x.test.test(l))!.kind; by.set(k, (by.get(k) ?? 0) + 1); }
  return KINDS.filter(k => by.has(k.kind)).map(k => ({ kind: k.kind, n: by.get(k.kind)!, fix: k.fix }));
}

export type Estimate = { minutes: number | null; fits: boolean; basis: string };
/** The time a build takes now: by the builder when it's ready, by hand when it isn't. */
export function estimate(row: { status: string; calls?: number }, p = pace()): Estimate {
  if (!p) return { minutes: null, fits: false, basis: 'no recorded builds (pnpm eval:speed)' };
  if (row.status === 'ready' && row.calls) {
    const minutes = Math.round((row.calls * p.secPerCall) / 6) / 10;
    return { minutes, fits: minutes <= BUDGET_MIN, basis: `${row.calls} call(s) × ${Math.round(p.secPerCall)} s per Figma call (${p.builds} recorded builds)` };
  }
  return { minutes: Math.round(p.handMin), fits: false, basis: `built by hand: median of ${p.builds} recorded Figma builds` };
}

/** One line: the time, against the goal, and what to fix first when it doesn't fit. */
export function verdict(row: { status: string; calls?: number; gaps: string[]; findings: string[]; note?: string }, p = pace()): string {
  const e = estimate(row, p);
  const t = e.minutes == null ? '? min' : `≈ ${e.minutes} min`;
  if (e.fits) return `⏱ ${t} (${e.basis}): within the ${BUDGET_MIN}-minute goal`;
  const bs = blockers([...row.gaps, ...row.findings, ...(row.status.startsWith('no-') && row.note ? [row.note] : [])]);
  return `⏱ ${t} (${e.basis}): over the ${BUDGET_MIN}-minute goal. Fix first, then rehearse again:${bs.map(b => `\n   · ${b.kind} (${b.n}): ${b.fix}`).join('')}`;
}
