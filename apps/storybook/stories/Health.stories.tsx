import type { Meta, StoryObj } from '@storybook/react';
import { useState, type ReactNode } from 'react';
import { Badge, Card, Chart, SegmentedControl, Table as DataTable, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import {
  AI_SPEED_WINDOW, COMPONENTS, DAYS, METRICS, SEMANTIC_TOKENS, SEMANTIC_TOTAL, TODAY,
  SCORED, change, longDate, mmss, shortDate, type Day, type MetricKey,
} from './_shared/metrics-data';

// Metrics/Health (owner's structure 2026-12-16: Overview and Health merged): the Health Score — the average of Accessibility, Figma Alignment,
// AI Readability and Component Status (AI Speed is a time, shown on its own) — big, the design system in numbers, one card per metric, and every
// metric by day. Every value comes from _shared/metrics-data.ts, the same one the other Metrics pages read.

const small = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const caption = { color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const grid = (min: number) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 'var(--helix-spacing-m)' });
const pct = (v: number | null) => v === null ? '—' : `${v}%`;

// "▲ 4 in 7 days" — up is good for every % metric; for AI Speed a lower time is the good direction.
function Trend({ delta, unit = ' pts', lowerIsBetter = false }: { delta: number | null; unit?: string; lowerIsBetter?: boolean }) {
  if (delta === null) return <span style={caption}>No earlier value</span>;
  if (delta === 0) return <span style={caption}>Same as 7 days ago</span>;
  const good = lowerIsBetter ? delta < 0 : delta > 0;
  const amount = unit === 'time' ? mmss(Math.abs(delta)) : `${Math.abs(delta)}${unit}`;
  return <Badge size="xs" variant={good ? 'success' : 'danger'} label={`${delta > 0 ? '▲' : '▼'} ${amount} in 7 days`} />;
}

function MetricCard({ label, value, detail, trend }: { label: string; value: string; detail: string; trend: ReactNode }) {
  return (
    <Card>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)', justifyItems: 'start' }}>
        <span style={caption}>{label}</span>
        <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{value}</strong>
        <span style={small}>{detail}</span>
        {trend}
      </div>
    </Card>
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
      ? <Chart variant="line" label={`AI Speed by ${by} (minutes)`} description={`Median time to first write of the last ${AI_SPEED_WINDOW} component builds, in minutes, by ${by}. Lower is faster.`} categories={categories}
          series={[{ name: 'AI Speed (min)', data: bs.map(b => { const sec = avg(b.days.map(d => d.aiSpeedSec)); return sec === null ? null : Math.round(sec / 6) / 10; }) }]} />
      : <Chart variant="area" label={`${label} by ${by} (%)`} description={`${label} in %, by ${by}. A day with no new measurement keeps the value of the day before; a month or year is the average of its days.`} categories={categories}
          series={[{ name: `${label} (%)`, data: bs.map(b => avg(b.days.map(d => d[metric as Exclude<ChartKey, 'aiSpeed' | 'componentStatus'>]))) }]} />;
  return (
    <Card header={<div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-m)' }}><span>Over time</span>
      <SegmentedControl label="Period" value={period} onChange={v => setPeriod(v as Period)} options={[{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} /></div>}>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-m)' }}>
        <SegmentedControl label="Metric" value={metric} onChange={v => setMetric(v as ChartKey)}
          options={[{ value: 'healthScore', label: 'Health Score' }, ...METRICS.map(m => ({ value: m.key, label: m.label }))]} />
        {chart}
      </div>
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
        description="How healthy Helix is today: the Health Score — the average of Accessibility, Figma Alignment, AI Readability and Component Status — the design system in numbers, each metric on its own card (AI Speed too, a time that isn't averaged in) and every one of them by day."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <Card>
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)', justifyItems: 'start' }}>
            <span style={caption}>Health Score</span>
            <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-display-6xl-bold-fontSize)', lineHeight: 'var(--helix-textStyle-display-6xl-bold-lineHeight)' }}>{pct(TODAY.healthScore)}</strong>
            <span style={small}>Average of the {counted} % metrics below, equal weight · AI Speed isn’t averaged in</span>
            <Trend delta={change('healthScore')} />
          </div>
        </Card>
        {/* The design system in numbers — always shown: components, and semantic tokens by type (never component tokens). */}
        <Card header="The design system">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-m)' }}>
            <div style={grid(120)}>
              <span style={{ display: 'grid' }}><strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{COMPONENTS.total}</strong><span style={small}>components</span></span>
              <span style={{ display: 'grid' }}><strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{SEMANTIC_TOTAL}</strong><span style={small}>semantic tokens</span></span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--helix-spacing-2xs)' }}>
              {SEMANTIC_TOKENS.map(t => <Badge key={t.label} variant="neutral" label={`${t.label} ${t.count}`} />)}
            </div>
          </div>
        </Card>
      </div>

      <div style={grid(200)}>
        <MetricCard label="Accessibility" value={pct(TODAY.accessibility)} detail="Automatic checks that pass, per component" trend={<Trend delta={change('accessibility')} />} />
        <MetricCard label="Figma Alignment" value={pct(TODAY.figmaAlignment)} detail={`${TODAY.figma?.synced ?? 0} aligned · ${TODAY.figma?.stale ?? 0} drifted · ${TODAY.figma?.missing ?? 0} not in Figma`} trend={<Trend delta={change('figmaAlignment')} />} />
        <MetricCard label="AI Readability" value={pct(TODAY.aiReadability)} detail="How well an agent understands Helix" trend={<Trend delta={change('aiReadability')} />} />
        <MetricCard label="Component Status" value={`${stable} of ${COMPONENTS.total}`} detail={`stable · ${COMPONENTS.byStatus.beta ?? 0} beta · ${COMPONENTS.byStatus.draft ?? 0} draft`} trend={<Trend delta={change('componentStatus')} />} />
        <MetricCard label="AI Speed" value={mmss(TODAY.aiSpeedSec)} detail={`Median time to first write, last ${AI_SPEED_WINDOW} builds · not in the Health Score`} trend={<Trend delta={change('aiSpeedSec')} unit="time" lowerIsBetter />} />
      </div>

      <OverTime />

      <span style={caption}>Last measured {longDate(TODAY.date)}. Each metric is refreshed by its own command — see the Table story.</span>
    </div>
  );
}

// Every number Helix measures about itself, where it shows and how to refresh it. Only automatic checks are scored
// (root CLAUDE.md rule 14); "Report" rows are shown but never averaged into a score. The Health Score's own metrics
// come first, from METRICS (_shared/metrics-data.ts), so their names and texts are the same as on the Dashboard.
type Row = { metric: string; measures: string; page: string; command: string; source: string; scored: boolean };
const SOURCES: Record<MetricKey, string> = { accessibility: 'quality/accessibility.json', figmaAlignment: 'contracts/figma-sync.json · quality/history.json', aiReadability: 'quality/ai-readiness.json', componentStatus: 'contracts/stability.json · quality/history.json', aiSpeed: 'quality/agent-speed.json' };
const GROUPS: Array<{ title: string; rows: Row[] }> = [
  { title: 'Health', rows: [
    { metric: 'Health Score', measures: 'Average of Accessibility, Figma Alignment, AI Readability and Component Status, equal weight. AI Speed is a time and isn’t averaged in.', page: 'Health', command: '—', source: 'apps/storybook/stories/_shared/metrics-data.ts', scored: true },
    ...METRICS.map(m => ({ metric: m.label, measures: m.measures, page: m.page.replace('Metrics/', ''), command: m.command, source: SOURCES[m.key], scored: (SCORED as string[]).includes(m.key) })),
  ] },
  { title: 'The design system', rows: [
    { metric: 'Components and semantic tokens', measures: 'How many components (by status) and semantic tokens by type (color, typography, spacing…) Helix has — never component tokens.', page: 'Health', command: 'pnpm quality snapshot', source: 'quality/dashboard.json · packages/tokens/src/tokens.json', scored: false },
    { metric: 'Governance coverage', measures: 'Share of contracts with rationale, neverUseFor and governance boundaries.', page: '—', command: 'pnpm verify:governance', source: 'quality/dashboard.json', scored: false },
  ] },
  { title: 'Components', rows: [
    { metric: 'Status (draft · beta · stable)', measures: 'Per component: contract, types, tokens, stories + axe, keyboard tests, AA contrast light and dark, reduced motion, eval — plus Figma.', page: 'Status', command: 'pnpm verify:stable', source: 'contracts/stability.json', scored: false },
    { metric: 'Code → Figma props match', measures: 'Props whose Figma property has the same name, type and order as in code (e.g. 240 of 252).', page: 'Each docs page (Code → Figma table)', command: 'pnpm docs:figma-map', source: '.ai/maps/figma-map.json', scored: false },
    { metric: 'Uses · Used by · Impact', measures: 'Which components each one renders, and which ones a change can reach.', page: 'Usage', command: 'pnpm docs:manifest', source: 'contracts/manifest.json', scored: false },
    { metric: 'Token usage', measures: 'Token references vs hardcoded colors and sizes in each component’s CSS.', page: '—', command: 'pnpm audit:token-usage', source: 'quality/token-audit.json', scored: false },
    { metric: 'Token exceptions', measures: 'Component tokens that skip the semantic layer, and why.', page: '—', command: 'pnpm docs:token-exceptions', source: '.ai/maps/component-token-exceptions.md', scored: false },
  ] },
  { title: 'AI agents', rows: [
    { metric: 'Eval pass rate', measures: 'Share of agent answers to the eval prompts that pass every check of their task.', page: 'AI/Evals', command: 'pnpm eval:run · pnpm eval:report', source: 'quality/dashboard.json', scored: false },
    { metric: 'Context ladder · tokens per answer', measures: 'Pass rate and token cost of the same tasks with more or less Helix context (none → AGENTS.md → MCP).', page: 'AI/Evals', command: 'pnpm quality snapshot', source: 'evals/ladder.json · rounds.json', scored: false },
    { metric: 'Improvement rounds', measures: 'Each eval round compared with the one before it: better, worse or the same.', page: 'AI/Evals', command: 'pnpm quality snapshot', source: 'quality/dashboard.json', scored: false },
    { metric: 'Build time per component', measures: 'Agent time to build each component, code and Figma, with reads, writes, checks and Figma calls.', page: 'AI/Speed', command: 'pnpm eval:speed · eval:timeline --explain <Name>', source: 'quality/agent-speed.json', scored: false },
    { metric: 'Hook catches', measures: 'What the guardrails stopped in real sessions: lint blocks, contracts not read, owner-gate asks, and whether the agent recovered.', page: '—', command: 'pnpm eval:traces', source: 'evals/traces/hooks/*.jsonl (local)', scored: false },
    { metric: 'Agent reliability', measures: 'Share of current eval answers that pass their task checklist.', page: 'AI/Evals', command: 'pnpm eval:report', source: 'quality/dashboard.json', scored: false },
    { metric: 'Rule compliance', measures: 'Share of eval answers free of each global mistake (doesn’t compile, invented props, raw colors…).', page: 'AI/Evals', command: 'pnpm eval:report', source: 'quality/dashboard.json', scored: false },
  ] },
];

function TablePage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Health — table"
        description="Every number Helix measures about itself: what it means, which page shows it and the command that refreshes it, then what the Health Score measures today. Scored metrics feed the Health Score; the rest are reports — a person’s review never counts in a score."
      />
      {GROUPS.map(group => (
        <Card key={group.title} header={group.title} padding="none">
          <DataTable>
            <TableHead>
              <tr data-helix-part="table-row">
                <TableHeaderCell>Metric</TableHeaderCell>
                <TableHeaderCell>What it measures</TableHeaderCell>
                <TableHeaderCell>Where to see it</TableHeaderCell>
                <TableHeaderCell>Refresh</TableHeaderCell>
                <TableHeaderCell>Data</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody data-helix-part="table-body">
              {group.rows.map(row => (
                <tr key={row.metric} data-helix-part="table-row">
                  <TableCell>
                    <span style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)', justifyItems: 'start' }}>
                      <strong>{row.metric}</strong>
                      <Badge size="xs" variant={row.scored ? 'success' : 'neutral'} label={row.scored ? 'Scored' : 'Report'} />
                    </span>
                  </TableCell>
                  <TableCell>{row.measures}</TableCell>
                  <TableCell>{row.page}</TableCell>
                  <TableCell><code>{row.command}</code></TableCell>
                  <TableCell><code>{row.source}</code></TableCell>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Card>
      ))}
      <Card header={`What the Health Score measures today: ${pct(TODAY.healthScore)}`} padding="none">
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
                <TableCell>{m.key === 'aiSpeed' ? `${mmss(TODAY.aiSpeedSec)} (not averaged)` : pct(TODAY[m.key])}</TableCell>
                <TableCell>{m.measures}</TableCell>
                <TableCell><code>{m.command}</code></TableCell>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Card>
    </div>
  );
}

const meta: Meta = { title: 'Metrics/Health', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Dashboard: Story = { render: () => <HealthScoreDashboard /> };
export const Table: Story = { render: () => <TablePage /> };
