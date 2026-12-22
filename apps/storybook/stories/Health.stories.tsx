import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { Badge, Card, Chart, SegmentedControl, Table as DataTable, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import { StatCard } from './_shared/StatCard';
import { CardTitle, TableCard } from './_shared/TableCard';
import {
  COMPONENTS, DAYS, METRICS, PROPS, SEMANTIC_TOKENS, SEMANTIC_TOTAL, TODAY,
  SCORED, before, longDate, minSec, shortDate, type Day, type MetricKey,
} from './_shared/metrics-data';

// Metrics/Health (owner's structure 2026-12-16: Overview and Health merged): the Health Score — the average of Accessibility, Figma Alignment,
// AI Readability, Component Status and Prop Consistency (AI Speed is a time, shown on its own) — big, the design system in numbers, one card per metric, and every
// metric by day. Every value comes from _shared/metrics-data.ts, the same one the other Metrics pages read.

const small = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const caption = { color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const grid = (min: number) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 'var(--helix-spacing-m)' });
const pct = (v: number | null) => v === null ? '—' : `${v}%`;

// How a metric moved in the last 7 days, in words: "Up from 33% on 9 Dec" (owner 2026-12-16: "▲ 67 pts" wasn't clear).
// Up is good for every % metric; for AI Speed a lower time is the good direction.
type TrendKey = Parameters<typeof before>[0];
function Trend({ metric, time = false }: { metric: TrendKey; time?: boolean }) {
  const now = TODAY[metric];
  const { value: then, date } = before(metric);
  if (now === null || then === null || !date) return <span style={caption}>No earlier value to compare</span>;
  const shown = time ? minSec(then) : `${then}%`;
  if (now === then) return <span style={caption}>Same as on {shortDate(date)}</span>;
  const good = time ? now < then : now > then;
  const word = time ? (now < then ? 'Faster than' : 'Slower than') : (now > then ? 'Up from' : 'Down from');
  return <Badge size="xs" variant={good ? 'success' : 'danger'} label={`${word} ${shown} on ${shortDate(date)}`} />;
}

// A metric's small card (StatCard): its name bold in the Card header, like every card on these pages.
function MetricCard({ label, value, detail, trend }: { label: string; value: string; detail: string; trend: ReactNode }) {
  return (
    <StatCard label={label}>
      <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{value}</strong>
      <span style={small}>{detail}</span>
      {trend}
    </StatCard>
  );
}

// The chart under the cards: pick a metric, see it by day, month or year. A metric that didn't change keeps its last
// value, so the curve is always drawn. A month or a year is the average of its days (counts: its last day).
type ChartKey = 'healthScore' | MetricKey;
type Period = 'day' | 'month' | 'year';
type Bucket = { label: string; days: Day[] };
function buckets(period: Period): Bucket[] {
  const last = TODAY.date;
  if (period === 'day') return DAYS.slice(-30).map(d => ({ label: shortDate(d.date), days: [d] }));
  if (period === 'month') {
    const [y, m] = last.split('-').map(Number) as [number, number];
    return Array.from({ length: 12 }, (_, i) => {
      const date = new Date(Date.UTC(y, m - 12 + i, 1));
      const key = date.toISOString().slice(0, 7);
      return { label: date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }), days: DAYS.filter(d => d.date.startsWith(key)) };
    });
  }
  const first = Number(DAYS[0]!.date.slice(0, 4));
  return Array.from({ length: Number(last.slice(0, 4)) - first + 1 }, (_, i) => ({ label: String(first + i), days: DAYS.filter(d => d.date.startsWith(String(first + i))) }));
}
const avg = (xs: Array<number | null>) => { const v = xs.filter((x): x is number => x !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };

function OverTime() {
  const [metric, setMetric] = useState<ChartKey>('healthScore');
  const [period, setPeriod] = useState<Period>('day');
  const bs = buckets(period);
  const categories = bs.map(b => b.label);
  const by = period === 'day' ? 'day' : period;
  const label = metric === 'healthScore' ? 'Health Score' : METRICS.find(m => m.key === metric)!.label;
  const chart = metric === 'componentStatus'
    ? <Chart variant="stacked-bar" label={`Component Status by ${by}`} description={`How many components were stable, beta and draft, by ${by} (a month or year shows its last day).`} categories={categories}
        series={['stable', 'beta', 'draft'].map(k => ({ name: k[0]!.toUpperCase() + k.slice(1), data: bs.map(b => b.days.at(-1)?.components?.[k] ?? null) }))} />
    : metric === 'aiSpeed'
      ? <Chart variant="line" label={`AI Speed by ${by} (minutes before the first write)`} description={`How many minutes an agent reads before it writes its first file, by ${by}. 2.5 = 2 and a half minutes.`} categories={categories}
          series={[{ name: 'Minutes before the first write', data: bs.map(b => { const sec = avg(b.days.map(d => d.aiSpeedSec)); return sec === null ? null : Math.round(sec / 6) / 10; }) }]} />
      : <Chart variant="area" label={`${label} by ${by} (%)`} description={`${label} in %, by ${by}. A day with no new measurement keeps the value of the day before; a month or year is the average of its days.`} categories={categories}
          series={[{ name: `${label} (%)`, data: bs.map(b => avg(b.days.map(d => d[metric as Exclude<ChartKey, 'aiSpeed' | 'componentStatus'>]))) }]} />;
  return (
    // The title on its own line; under it, the two switches in the same order: metric on the left, Day/Month/Year on
    // the right (owner 2026-12-16).
    <Card header={<span style={{ display: 'grid', gap: 'var(--helix-spacing-m)' }}>
      Over time
      <span style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-s)', fontWeight: 'normal' }}>
        <SegmentedControl label="Metric" value={metric} onChange={v => setMetric(v as ChartKey)}
          options={[{ value: 'healthScore', label: 'Health Score' }, ...METRICS.map(m => ({ value: m.key, label: m.label }))]} />
        <SegmentedControl label="Period" value={period} onChange={v => setPeriod(v as Period)} options={[{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
      </span>
    </span>}>
      {chart}
    </Card>
  );
}

function HealthScoreDashboard() {
  const stable = COMPONENTS.byStatus.stable ?? 0;
  const counted = SCORED.filter(k => TODAY[k] !== null).length;
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Health"
        description="How healthy Helix is today: the Health Score (the average of Accessibility, Figma Alignment, AI Readability, Component Status and Prop Consistency) the design system in numbers, each metric on its own card (AI Speed too, a time that isn't averaged in) and every one of them by day."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <Card header="Health Score">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)', justifyItems: 'start' }}>
            <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-display-6xl-bold-fontSize)', lineHeight: 'var(--helix-textStyle-display-6xl-bold-lineHeight)' }}>{pct(TODAY.healthScore)}</strong>
            <span style={small}>Average of the {counted} % metrics below, equal weight</span>
            <Trend metric="healthScore" />
          </div>
        </Card>
        {/* UI Kit — always shown: components | semantic tokens, with the tokens' types grouped under their total
            (never component tokens). */}
        <Card header="UI Kit">
          <div style={{ display: 'grid', gridTemplateColumns: 'auto auto 1fr', columnGap: 'var(--helix-spacing-l)', alignItems: 'start' }}>
            <span style={{ display: 'grid' }}>
              <strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{COMPONENTS.total}</strong>
              <span style={small}>components</span>
            </span>
            <span aria-hidden="true" style={{ alignSelf: 'stretch', borderLeft: 'var(--helix-borderWidth-thin) solid var(--helix-color-border-neutral-light)' }} />
            <span style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
              <span style={{ display: 'grid' }}>
                <strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{SEMANTIC_TOTAL}</strong>
                <span style={small}>semantic tokens</span>
              </span>
              {/* Types in 3 columns split by vertical dividers; a dotted leader runs from each type to its count, so the
                  eye follows Color to 78, not to the column beside it (owner 2026-12-16). */}
              <ul aria-label="Semantic tokens by type" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoFlow: 'column', gridTemplateRows: `repeat(${Math.ceil(SEMANTIC_TOKENS.length / 3)}, auto)`, rowGap: 'var(--helix-spacing-2xs)', margin: 0, padding: 0, listStyle: 'none' }}>
                {SEMANTIC_TOKENS.map((t, i) => {
                  const col = Math.floor(i / Math.ceil(SEMANTIC_TOKENS.length / 3));
                  return (
                    <li key={t.label} style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--helix-spacing-2xs)', paddingInline: 'var(--helix-spacing-s)', borderLeft: col > 0 ? 'var(--helix-borderWidth-thin) solid var(--helix-color-border-neutral-light)' : undefined, ...(col === 0 ? { paddingLeft: 0 } : {}), ...small }}>
                      <span>{t.label}</span>
                      <span aria-hidden="true" style={{ flex: 1, borderBottom: 'var(--helix-borderWidth-thin) dotted var(--helix-color-border-neutral-light)' }} />
                      <strong style={{ color: 'var(--helix-color-text-neutral)' }}>{t.count}</strong>
                    </li>
                  );
                })}
              </ul>
            </span>
          </div>
        </Card>
      </div>

      <div style={grid(200)}>
        <MetricCard label="Accessibility" value={pct(TODAY.accessibility)} detail="Automatic checks that pass, per component" trend={<Trend metric="accessibility" />} />
        <MetricCard label="Figma Alignment" value={pct(TODAY.figmaAlignment)} detail={`${TODAY.figma?.synced ?? 0} aligned · ${TODAY.figma?.stale ?? 0} drifted · ${TODAY.figma?.missing ?? 0} not in Figma`} trend={<Trend metric="figmaAlignment" />} />
        <MetricCard label="AI Readability" value={pct(TODAY.aiReadability)} detail="How well an agent understands Helix" trend={<Trend metric="aiReadability" />} />
        <MetricCard label="Component Status" value={`${stable} of ${COMPONENTS.total}`} detail={`stable · ${COMPONENTS.byStatus.beta ?? 0} beta · ${COMPONENTS.byStatus.draft ?? 0} draft`} trend={<Trend metric="componentStatus" />} />
        <MetricCard label="Prop Consistency" value={pct(TODAY.propConsistency)} detail={`${PROPS.consistent} of ${PROPS.shared} shared prop names agree`} trend={<Trend metric="propConsistency" />} />
        <MetricCard label="AI Speed" value={minSec(TODAY.aiSpeedSec)} detail="Before an agent writes its first file" trend={<Trend metric="aiSpeedSec" time />} />
      </div>

      <OverTime />

      <span style={caption}>Last measured {longDate(TODAY.date)}. Each metric is refreshed by its own command: see the Table story.</span>
    </div>
  );
}

// Every number Helix measures about itself, where it shows and how to refresh it. Only automatic checks are scored
// (ADR-005 › Metrics); "Report" rows are shown but never averaged into a score. The Health Score's own metrics
// come first, from METRICS (_shared/metrics-data.ts), so their names and texts are the same as on the Dashboard.
type Row = { metric: string; measures: string; page: string; command: string; source: string; scored: boolean };
const SOURCES: Record<MetricKey, string> = { accessibility: 'quality/accessibility.json', figmaAlignment: 'contracts/figma-sync.json · quality/history.json', aiReadability: 'quality/ai-readiness.json', componentStatus: 'contracts/stability.json · quality/history.json', propConsistency: '.ai/maps/props-analysis.json', aiSpeed: 'quality/agent-speed.json' };
const GROUPS: Array<{ title: string; rows: Row[] }> = [
  { title: 'Health', rows: [
    { metric: 'Health Score', measures: 'Average of Accessibility, Figma Alignment, AI Readability, Component Status and Prop Consistency, equal weight. AI Speed is a time and isn’t averaged in.', page: 'Health', command: '—', source: 'apps/storybook/stories/_shared/metrics-data.ts', scored: true },
    ...METRICS.map(m => ({ metric: m.label, measures: m.measures, page: m.page.replace('Metrics/', ''), command: m.command, source: SOURCES[m.key], scored: (SCORED as string[]).includes(m.key) })),
  ] },
  { title: 'The design system', rows: [
    { metric: 'Components and semantic tokens', measures: 'How many components (by status) and semantic tokens by type (color, typography, spacing…) Helix has: never component tokens.', page: 'Health', command: 'pnpm quality snapshot', source: 'quality/dashboard.json · packages/tokens/src/tokens.json', scored: false },
    { metric: 'Governance coverage', measures: 'Share of contracts with rationale, neverUseFor and governance boundaries.', page: '—', command: 'pnpm verify:governance', source: 'quality/dashboard.json', scored: false },
  ] },
  { title: 'Components', rows: [
    { metric: 'Status (draft · beta · stable)', measures: 'Per component: contract, types, tokens, stories + axe, keyboard tests, AA contrast light and dark, reduced motion, eval, plus Figma.', page: 'Status', command: 'pnpm verify:stable', source: 'contracts/stability.json', scored: false },
    { metric: 'Code → Figma props match', measures: 'Props whose Figma property has the same name, type and order as in code (e.g. 240 of 252).', page: 'Each docs page (Code → Figma table)', command: 'pnpm docs:figma-map', source: '.ai/maps/figma-map.json', scored: false },
    { metric: 'Uses · Used by · Impact', measures: 'Which components each one renders, and which ones a change can reach.', page: 'Usage', command: 'pnpm docs:manifest', source: 'contracts/manifest.json', scored: false },
    { metric: 'Token usage', measures: 'Token references vs hardcoded colors and sizes in each component’s CSS.', page: '—', command: 'pnpm audit:token-usage', source: 'quality/token-audit.json', scored: false },
    { metric: 'Token exceptions', measures: 'Component tokens that skip the semantic layer, and why.', page: '—', command: 'pnpm docs:token-exceptions', source: '.ai/maps/component-token-exceptions.md', scored: false },
  ] },
  { title: 'AI agents', rows: [
    { metric: 'Eval pass rate', measures: 'Share of agent answers to the eval prompts that pass every check of their task.', page: 'AI/Evals', command: 'pnpm eval:run · pnpm eval:report', source: 'quality/dashboard.json', scored: false },
    { metric: 'Context ladder · tokens per answer', measures: 'Pass rate and token cost of the same tasks with more or less Helix context (none → AGENTS.md → MCP).', page: 'AI/Evals', command: 'pnpm quality snapshot', source: 'evals/ladder.json · rounds.json', scored: false },
    { metric: 'Improvement rounds', measures: 'Each eval round compared with the one before it: better, worse or the same.', page: 'AI/Evals', command: 'pnpm quality snapshot', source: 'quality/dashboard.json', scored: false },
    { metric: 'Build time per component', measures: 'Clean agent time to build each component, code and Figma (waits for the person never count), with reads, writes, checks and Figma calls.', page: 'AI/Speed', command: 'pnpm eval:speed · eval:timeline --explain <Name>', source: 'quality/agent-speed.json', scored: false },
    { metric: 'Hook catches', measures: 'What the guardrails stopped in real sessions: lint blocks, contracts not read, owner-gate asks, and whether the agent recovered.', page: '—', command: 'pnpm eval:traces', source: 'evals/traces/hooks/*.jsonl (local)', scored: false },
    { metric: 'Agent reliability', measures: 'Share of current eval answers that pass their task checklist.', page: 'AI/Evals', command: 'pnpm eval:report', source: 'quality/dashboard.json', scored: false },
    { metric: 'Rule compliance', measures: 'Share of eval answers free of each global mistake (doesn’t compile, invented props, raw colors…).', page: 'AI/Evals', command: 'pnpm eval:report', source: 'quality/dashboard.json', scored: false },
  ] },
];

function TablePage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Health Table"
        description="Every number Helix measures about itself: what it means, which page shows it and the command that refreshes it, then what the Health Score measures today. Scored metrics feed the Health Score; the rest are reports: a person’s review never counts in a score."
      />
      {GROUPS.map(group => (
        <TableCard key={group.title} title={group.title}>
          <DataTable>
            <TableHead>
              <tr data-helix-part="table-row">
                <TableHeaderCell>Metric</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>What it measures</TableHeaderCell>
                <TableHeaderCell>Where to see it</TableHeaderCell>
                <TableHeaderCell>Refresh</TableHeaderCell>
                <TableHeaderCell>Data</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody data-helix-part="table-body">
              {group.rows.map(row => (
                <tr key={row.metric} data-helix-part="table-row">
                  <TableCell><strong>{row.metric}</strong></TableCell>
                  <TableCell><Badge size="xs" variant={row.scored ? 'success' : 'neutral'} label={row.scored ? 'Scored' : 'Report'} /></TableCell>
                  <TableCell>{row.measures}</TableCell>
                  <TableCell>{row.page}</TableCell>
                  <TableCell><code>{row.command}</code></TableCell>
                  <TableCell><code>{row.source}</code></TableCell>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </TableCard>
      ))}
      <TableCard title={`What the Health Score measures today: ${pct(TODAY.healthScore)}`}>
        <DataTable>
          <TableHead>
            <tr data-helix-part="table-row">
              <TableHeaderCell>Metric</TableHeaderCell>
              <TableHeaderCell>Value</TableHeaderCell>
              <TableHeaderCell>How</TableHeaderCell>
              <TableHeaderCell>Recompute</TableHeaderCell>
            </tr>
          </TableHead>
          <tbody data-helix-part="table-body">
            {METRICS.map(m => (
              <tr key={m.key} data-helix-part="table-row">
                <TableCell><strong>{m.label}</strong></TableCell>
                <TableCell>{m.key === 'aiSpeed' ? `${minSec(TODAY.aiSpeedSec)} (not averaged)` : pct(TODAY[m.key])}</TableCell>
                <TableCell>{m.measures}</TableCell>
                <TableCell><code>{m.command}</code></TableCell>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </TableCard>
    </div>
  );
}

const meta: Meta = { title: 'Metrics/Health', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Dashboard: Story = { render: () => <HealthScoreDashboard /> };
export const Table: Story = { render: () => <TablePage /> };
