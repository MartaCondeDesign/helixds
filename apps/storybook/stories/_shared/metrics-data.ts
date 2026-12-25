// One source for every number on the Metrics pages (owner's structure 2026-12-16): the Health Score dashboard, the
// Status overview and the Accessibility graph all read their daily values from here, so one metric has one name and
// one value everywhere. Nothing is hand-written: every value comes from a file a command regenerates.
//
//   Accessibility      quality/accessibility(-history).json   pnpm a11y
//   Figma Alignment    quality/history.json · dashboard.json  pnpm verify:stable · pnpm quality snapshot
//   AI Readability     quality/ai-readiness(-history).json    pnpm readiness
//   Component Status   quality/history.json · dashboard.json  pnpm verify:stable · pnpm quality snapshot
//   Prop Consistency   .ai/maps/props-analysis.json            pnpm analyze:props (from the contracts; first measured 2026-12-20)
//   AI Speed           quality/agent-speed.json               pnpm eval:speed   (a time: shown, not averaged)
//
// A metric that didn't change on a day keeps the day before's value, so a chart is drawn every day — it never
// appears one day and disappears the next. Days before a metric was first measured have no value (a gap).
import dashboard from '../../../../quality/dashboard.json';
import history from '../../../../quality/history.json';
import accessibility from '../../../../quality/accessibility.json';
import accessibilityHistory from '../../../../quality/accessibility-history.json';
import readiness from '../../../../quality/ai-readiness.json';
import readinessHistory from '../../../../quality/ai-readiness-history.json';
import rawSpeed from '../../../../quality/agent-speed.json';
import propsAnalysis from '../../../../.ai/maps/props-analysis.json';
import tokensJson from '../../../../packages/tokens/src/tokens.json';

type Snapshot = { generatedAt: string; components: { total: number; byStatus: Record<string, number> }; figma: Record<string, number> };
type HistoryPoint = { date: string; components?: Record<string, number>; figma?: Record<string, number> };
type A11yDay = { date: string; score: number | null };
type ReadinessPoint = { date: string; score: number | null; readable: number; used: number | null };
type Build = { name: string; phase: 'code' | 'figma'; started: string; ttfwSec: number | null };

const snap = dashboard as unknown as Snapshot;
const hist = history as unknown as HistoryPoint[];
const builds = (rawSpeed as unknown as { builds: Build[] }).builds;

// ── AI Speed ──────────────────────────────────────────────────────────────────────────────────────────────────
// The median time to first write of the last few code builds: how fast an agent starts building a component now.
export const AI_SPEED_WINDOW = 5;
const codeBuilds = builds.filter(b => b.phase === 'code' && b.ttfwSec !== null).sort((a, b) => a.started.localeCompare(b.started));
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const speedUpTo = (date: string) => median(codeBuilds.filter(b => b.started.slice(0, 10) <= date).slice(-AI_SPEED_WINDOW).map(b => b.ttfwSec as number));
export const mmss = (sec: number | null) => sec === null ? '—' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
// "2 min 11 s" — how a time reads on a card (owner 2026-12-16: "2:11" alone wasn't clear).
export const minSec = (sec: number | null) => { if (sec === null) return '—'; const m = Math.floor(sec / 60), r = Math.round(sec % 60); return m ? `${m} min${r ? ` ${r} s` : ''}` : `${r} s`; };

// ── The metrics, in the order they're shown ──────────────────────────────────────────────────────────────────
// The five % metrics the Health Score averages; AI Speed is a time and stays out of it (owner 2026-12-16). Prop
// Consistency joined on 2026-12-20 (owner: it counts from day one).
export type ScoredKey = 'accessibility' | 'figmaAlignment' | 'aiReadability' | 'componentStatus' | 'propConsistency';
export type MetricKey = ScoredKey | 'aiSpeed';
export const METRICS: Array<{ key: MetricKey; label: string; measures: string; page: string; command: string }> = [
  { key: 'accessibility', label: 'Accessibility', measures: 'Average of the per-component accessibility scores: the share of automatic checks (keys, focus, axe, contrast, target size, reflow…) that apply and pass. A person’s review never counts.', page: 'Metrics/Accessibility', command: 'pnpm a11y' },
  { key: 'figmaAlignment', label: 'Figma Alignment', measures: 'Share of components that are in Figma and aligned with code (no drift in tokens, CSS, props or anatomy). Layout components aren’t required in Figma and aren’t counted.', page: 'Metrics/Status', command: 'pnpm verify:stable' },
  { key: 'aiReadability', label: 'AI Readability', measures: 'How well an agent understands Helix: the overall readiness score once agents’ answers are rated, the Readable score (entry points, contracts, types, tokens, docs, guardrails) until then.', page: 'Metrics/AI/Readability', command: 'pnpm readiness' },
  { key: 'componentStatus', label: 'Component Status', measures: 'Share of components that are stable: the 8 automatic criteria pass and they are aligned in Figma.', page: 'Metrics/Status', command: 'pnpm verify:stable' },
  { key: 'propConsistency', label: 'Prop Consistency', measures: 'Of the prop names two or more components share, the share that agree: one kind of value (text, number, boolean…) and, for an enum, one set of values. Read from every contract.', page: 'Metrics/Props', command: 'pnpm analyze:props' },
  { key: 'aiSpeed', label: 'AI Speed', measures: `Median time to first write of the last ${AI_SPEED_WINDOW} component builds: how long an agent reads before it can start writing. A time, not a %: shown on its own, never averaged into the Health Score (owner 2026-12-16).`, page: 'Metrics/AI/Speed', command: 'pnpm eval:speed' },
];

export const SCORED: ScoredKey[] = ['accessibility', 'figmaAlignment', 'aiReadability', 'componentStatus', 'propConsistency'];

export type Day = {
  date: string;
  accessibility: number | null;
  figmaAlignment: number | null;
  aiReadability: number | null;
  componentStatus: number | null;
  propConsistency: number | null; // % of shared prop names that agree
  aiSpeedSec: number | null; // median time to first write, seconds
  components: Record<string, number> | null; // draft / beta / stable counts
  figma: Record<string, number> | null;
  healthScore: number | null;
};

const figmaPct = (f: Record<string, number> | undefined | null) => {
  if (!f) return null;
  const counted = (f.synced ?? 0) + (f.stale ?? 0) + (f.missing ?? 0);
  return counted ? Math.round(((f.synced ?? 0) / counted) * 100) : null;
};
const stablePct = (c: Record<string, number> | undefined | null) => {
  if (!c) return null;
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  return total ? Math.round(((c.stable ?? 0) / total) * 100) : null;
};
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

// Prop Consistency is read from the contracts as they are now, so it has a value from the day it was first measured
// (2026-12-20) on: earlier days have none (a gap), and every day since carries today's value.
export const PROPS = (propsAnalysis as unknown as { consistency: { shared: number; consistent: number; score: number | null; discordant: string[] } }).consistency;
const PROPS_FIRST_DAY = '2026-12-20';
const today = [snap.generatedAt, accessibility.generatedAt, readiness.generatedAt, ...builds.map(b => b.started)].map(s => s.slice(0, 10)).sort().at(-1)!;
const firstDay = [hist[0]?.date, (accessibilityHistory as A11yDay[])[0]?.date, (readinessHistory as ReadinessPoint[])[0]?.date, codeBuilds[0]?.started.slice(0, 10)].filter(Boolean).sort()[0] as string;

// The latest point of each source on or before a day (the carry-forward).
function latestOn<T extends { date: string }>(points: T[], date: string): T | undefined {
  let found: T | undefined;
  for (const p of points) if (p.date <= date) found = p; else break;
  return found;
}
const sortedHist = [...hist].sort((a, b) => a.date.localeCompare(b.date));
const sortedA11y = [...(accessibilityHistory as A11yDay[])].sort((a, b) => a.date.localeCompare(b.date));
const sortedReadiness = [...(readinessHistory as ReadinessPoint[])].sort((a, b) => a.date.localeCompare(b.date));

export const healthOf = (d: Pick<Day, ScoredKey>) => {
  const values = SCORED.map(k => d[k]).filter((v): v is number => v !== null);
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
};

export const DAYS: Day[] = (() => {
  const out: Day[] = [];
  for (let d = new Date(`${firstDay}T00:00:00Z`); isoDay(d) <= today; d.setUTCDate(d.getUTCDate() + 1)) {
    const date = isoDay(d);
    const isToday = date === today;
    const h = latestOn(sortedHist, date);
    const a = latestOn(sortedA11y, date);
    const r = latestOn(sortedReadiness, date);
    const components = isToday ? snap.components.byStatus : h?.components ?? null;
    const figma = isToday ? snap.figma : h?.figma ?? null;
    const sec = speedUpTo(date);
    const day = {
      date,
      accessibility: isToday ? accessibility.score : a?.score ?? null,
      figmaAlignment: figmaPct(figma),
      aiReadability: isToday ? (readiness.score ?? readiness.readable.score) : r ? r.score ?? r.readable : null,
      componentStatus: stablePct(components),
      propConsistency: date >= PROPS_FIRST_DAY || isToday ? PROPS.score : null,
      aiSpeedSec: sec,
      components,
      figma,
    };
    out.push({ ...day, healthScore: healthOf(day) });
  }
  return out;
})();

export const TODAY = DAYS.at(-1)!;
export const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// A metric `days` days before the last one, and that day — for "Up from 33% on 9 Dec".
export function before(key: ScoredKey | 'healthScore' | 'aiSpeedSec', days = 7) {
  const day = DAYS[Math.max(0, DAYS.length - 1 - days)];
  return { value: day?.[key] ?? null, date: day?.date ?? null };
}

// ── The design system in numbers: components and semantic tokens by type (never component tokens) ─────────────
type TokenNode = { [k: string]: unknown };
const countTokens = (node: unknown): number => {
  if (!node || typeof node !== 'object') return 0;
  if ('$value' in (node as TokenNode)) return 1;
  return Object.entries(node as TokenNode).filter(([k]) => k === '$root' || !k.startsWith('$')).reduce((n, [, v]) => n + countTokens(v), 0);
};
const semantic = (tokensJson as unknown as { semantic: TokenNode }).semantic;
const TOKEN_TYPES: Array<{ label: string; groups: string[] }> = [
  { label: 'Color', groups: ['color'] },
  { label: 'Typography', groups: ['textStyle', 'fontSize', 'lineHeight'] },
  { label: 'Spacing', groups: ['spacing'] },
  { label: 'Size', groups: ['size'] },
  { label: 'Radius', groups: ['radius'] },
  { label: 'Border width', groups: ['borderWidth'] },
  { label: 'Shadow', groups: ['shadow'] },
  { label: 'Motion', groups: ['duration', 'easing', 'blur', 'transform'] },
];
const listed = new Set(TOKEN_TYPES.flatMap(t => t.groups));
const unlisted = Object.keys(semantic).filter(k => !k.startsWith('$') && !listed.has(k));
// A new semantic group shows on its own as "Other" until it gets a type above.
export const SEMANTIC_TOKENS = [
  ...TOKEN_TYPES.map(t => ({ label: t.label, count: t.groups.reduce((n, g) => n + countTokens(semantic[g]), 0) })),
  ...(unlisted.length ? [{ label: 'Other', count: unlisted.reduce((n, g) => n + countTokens(semantic[g]), 0) }] : []),
].filter(t => t.count > 0);
export const SEMANTIC_TOTAL = SEMANTIC_TOKENS.reduce((n, t) => n + t.count, 0);
export const COMPONENTS = snap.components;
