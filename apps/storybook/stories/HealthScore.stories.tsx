import type { Meta, StoryObj } from '@storybook/react';
import { useState, type ReactNode } from 'react';
import { Badge, Card, Chart, SegmentedControl, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import {
  AI_SPEED_WINDOW, COMPONENTS, DAYS, METRICS, SEMANTIC_TOKENS, SEMANTIC_TOTAL, TODAY,
  SCORED, change, longDate, mmss, shortDate, type Day, type MetricKey,
} from './_shared/metrics-data';

// Metrics/Health Score (owner's structure 2026-12-16): the Health Score — the average of Accessibility, Figma Alignment,
// AI Readability and Component Status (AI Speed is a time, shown on its own) — big, the design system in numbers, one card per metric, and every
// metric by day. Every value comes from _shared/metrics-data.ts, the same one the other Metrics pages read.

const small = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const caption = { color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const grid = (min: number) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 'var(--helix-spacing-m)' });
const pct = (v: number | null) => v === null ? '—' : `${v}%`;
const RANGES = { '30': 30, '90': 90, all: Infinity } as const;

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

// The chart under the cards: pick a metric, see it by day. A metric that didn't change keeps its last value.
type ChartKey = 'healthScore' | MetricKey;
function OverTime() {
  const [metric, setMetric] = useState<ChartKey>('healthScore');
  const [range, setRange] = useState<keyof typeof RANGES>('30');
  const days = DAYS.slice(-Math.min(DAYS.length, RANGES[range]));
  const categories = days.map(d => shortDate(d.date));
  const label = metric === 'healthScore' ? 'Health Score' : METRICS.find(m => m.key === metric)!.label;
  const chart = metric === 'componentStatus'
    ? <Chart variant="stacked-bar" label="Component Status by day" description="How many components were stable, beta and draft each day." categories={categories}
        series={['stable', 'beta', 'draft'].map(k => ({ name: k[0]!.toUpperCase() + k.slice(1), data: days.map(d => d.components?.[k] ?? null) }))} />
    : metric === 'aiSpeed'
      ? <Chart variant="line" label="AI Speed by day (minutes)" description={`Median time to first write of the last ${AI_SPEED_WINDOW} component builds, in minutes. Lower is faster.`} categories={categories}
          series={[{ name: 'AI Speed (min)', data: days.map(d => d.aiSpeedSec === null ? null : Math.round(d.aiSpeedSec / 6) / 10) }]} />
      : <Chart variant="area" label={`${label} by day (%)`} description={`${label} each day, in %. A day with no new measurement keeps the value of the day before.`} categories={categories}
          series={[{ name: `${label} (%)`, data: days.map(d => (d as Day)[metric as Exclude<ChartKey, 'aiSpeed' | 'componentStatus'>]) }]} />;
  return (
    <Card header={<div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-m)' }}><span>Over time</span>
      <SegmentedControl label="Range" value={range} onChange={v => setRange(v as keyof typeof RANGES)} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'All' }]} /></div>}>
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
        title="Health Score"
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

      <span style={caption}>Last measured {longDate(TODAY.date)}. Each metric is refreshed by its own command — see the Catalogue story.</span>
    </div>
  );
}

function CataloguePage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Catalogue"
        description="What each metric in the Health Score measures, which page shows it in detail and the command that refreshes it. Only automatic checks are scored — a person’s review never counts."
      />
      <Card padding="none">
        <Table>
          <TableHead>
            <tr data-helix-part="table-row">
              <TableHeaderCell>Metric</TableHeaderCell>
              <TableHeaderCell>Today</TableHeaderCell>
              <TableHeaderCell>What it measures</TableHeaderCell>
              <TableHeaderCell>Page</TableHeaderCell>
              <TableHeaderCell>Refresh</TableHeaderCell>
            </tr>
          </TableHead>
          <tbody data-helix-part="table-body">
            <tr data-helix-part="table-row">
              <TableCell><strong>Health Score</strong></TableCell>
              <TableCell>{pct(TODAY.healthScore)}</TableCell>
              <TableCell>Average of Accessibility, Figma Alignment, AI Readability and Component Status, equal weight. A metric not measured yet is left out rather than counted as 0. AI Speed is a time and isn’t averaged in.</TableCell>
              <TableCell>Metrics/Health Score</TableCell>
              <TableCell><code>—</code></TableCell>
            </tr>
            {METRICS.map(m => (
              <tr key={m.key} data-helix-part="table-row">
                <TableCell><strong>{m.label}</strong></TableCell>
                <TableCell>{m.key === 'aiSpeed' ? mmss(TODAY.aiSpeedSec) : pct(TODAY[m.key])}</TableCell>
                <TableCell>{m.measures}</TableCell>
                <TableCell>{m.page}</TableCell>
                <TableCell><code>{m.command}</code></TableCell>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

const meta: Meta = { title: 'Metrics/Health Score', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Dashboard: Story = { render: () => <HealthScoreDashboard /> };
export const Catalogue: Story = { render: () => <CataloguePage /> };
