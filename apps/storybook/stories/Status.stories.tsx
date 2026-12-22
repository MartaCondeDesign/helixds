import type { Meta, StoryObj } from '@storybook/react-vite';
import type * as React from 'react';
import { IconAlertTriangleFilled, IconCircleCheckFilled, IconCircleXFilled, IconMinus } from '@tabler/icons-react';
import { Badge, Card, Chart, Icon, SegmentedControl, Tooltip } from '@helixds/react';
import { useState } from 'react';
import { DAYS, shortDate } from './_shared/metrics-data';
import type { BadgeVariant } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import { CardTitle, TableCard } from './_shared/TableCard';
import stability from '../../../contracts/stability.json';

const meta: Meta = {
  title: 'Metrics/Status',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        story: 'Every component’s status, computed from 8 automatic criteria + Figma: generated from `contracts/stability.json` (`pnpm verify:stable`), nothing here is hand-written.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  stable: 'success',
  beta: 'warning',
  draft: 'neutral',
  deprecated: 'danger',
  unknown: 'neutral',
};

const STATUS_LEGEND: { status: string; description: string }[] = [
  { status: 'draft',      description: 'The component exists and works, but at least one of the 8 automatic criteria still fails (hover a ✗ to see what).' },
  { status: 'beta',       description: 'All 8 automatic criteria pass: built, in Storybook, tokens applied, accessible and tested in light and dark. Not in Figma yet (✗), or in Figma but out of date (⚠).' },
  { status: 'stable',     description: 'Beta, and in Figma aligned with code (✓). A component falls back to beta as soon as its tokens, CSS, props or anatomy change in code until Figma is updated.' },
  { status: 'deprecated', description: 'Scheduled for removal: do not use in new work; existing usages should migrate off it. The only status set by hand.' },
];

type CriterionKey = keyof typeof stability.criteria;
const CRITERIA = Object.entries(stability.criteria) as [CriterionKey, { label: string; description: string }][];

// Mirrors Storybook's own id sanitizer: "{Components|Layout}/{Name}" -> "components-name"/"layout-name",
// lowercased, no word-splitting on camelCase — matches what /index.json actually serves.
function storyDocsHref(category: string, name: string): string {
  const group = category === 'layout' ? 'layout' : 'components';
  return `/?path=/docs/${group}-${name.toLowerCase()}--docs`;
}

function Check({ ok, details = [] }: { ok: boolean; details?: string[] }) {
  return (
    <span title={ok ? undefined : details.join('\n')} style={{ display: 'inline-flex' }}>
      <Icon
        icon={ok ? IconCircleCheckFilled : IconCircleXFilled}
        size={16}
        color={ok ? 'var(--helix-color-icon-success)' : 'var(--helix-color-icon-danger)'}
        decorative={false}
        label={ok ? 'Yes' : `No: ${details.join('; ')}`}
      />
    </span>
  );
}

// Figma column — three states, not two: ✗ is only for "not there"; something that exists but needs
// updating is a warning, not a failure (scripts/figma-drift.ts decides which).
const FIGMA_MARK = {
  synced:  { icon: IconCircleCheckFilled,   color: 'var(--helix-color-icon-success)', label: 'In Figma and aligned with code' },
  drift:   { icon: IconAlertTriangleFilled, color: 'var(--helix-color-icon-warning)', label: 'In Figma but out of date' },
  missing: { icon: IconCircleXFilled,       color: 'var(--helix-color-icon-danger)',  label: 'Not in Figma' },
  exempt:  { icon: IconMinus,               color: 'var(--helix-color-icon-neutral-light)', label: 'Not required: Layout components aren\'t built in Figma for now' },
} as const;

function FigmaMark({ state, details }: { state: keyof typeof FIGMA_MARK; details: string[] }) {
  const { icon, color, label } = FIGMA_MARK[state];
  const text = details.length ? `${label}: ${details.join('; ')}` : label;
  return (
    <span title={text} style={{ display: 'inline-flex' }}>
      <Icon icon={icon} size={16} color={color} decorative={false} label={text} />
    </span>
  );
}

const TH_STYLE: React.CSSProperties = {
  textAlign: 'left',
  padding: 'var(--helix-spacing-xs) var(--helix-spacing-s)',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--helix-color-text-neutral-lightest)',
  borderBottom: '1px solid var(--helix-color-border-neutral)',
};

// Criterion headers explain themselves in a Helix Tooltip (above the header) on hover/focus. text-transform and
// letter-spacing live on the label span, not the <th>, so the tooltip content (a descendant of the
// <th>) doesn't inherit the header's uppercase styling.
const { textTransform, letterSpacing, ...HINT_TH_STYLE } = TH_STYLE;

function HeaderHint({ label, description }: { label: string; description: string }) {
  return (
    <Tooltip label={description}>
      <span tabIndex={0} style={{ textTransform, letterSpacing }}>{label}</span>
    </Tooltip>
  );
}

const TD_STYLE: React.CSSProperties = {
  padding: 'var(--helix-spacing-xs) var(--helix-spacing-s)',
  fontSize: 13,
  borderBottom: '1px solid var(--helix-color-border-neutral-light)',
  color: 'var(--helix-color-text-neutral)',
};

export const Table: Story = {
  render: () => {
    const rows = [...stability.components].sort((a, b) => a.name.localeCompare(b.name));
    const byStatus = rows.reduce<Record<string, number>>((acc, r) => {
      acc[r.status] = (acc[r.status] ?? 0) + 1;
      return acc;
    }, {});
    const figmaCount = (state: string) => rows.filter(r => r.figma.state === state).length;

    return (
      <div>
        <StoryHeader
          title="Status"
          description={`Status of ${rows.length} components, computed by pnpm verify:stable (ADR-005 › Status) from 8 automatic criteria (real checks run in a browser, in light and dark mode, not opinions) plus Figma (${figmaCount('synced')} aligned, ${figmaCount('drift')} out of date, ${figmaCount('missing')} not in Figma, ${figmaCount('exempt')} not required). Hover a ✗ or ⚠ to see what's missing or what changed. Last run: ${new Date(stability.generatedAt).toLocaleString()}.`}
        />

        <div style={{ display: 'flex', gap: 'var(--helix-spacing-s)', marginBottom: 'var(--helix-spacing-l)' }}>
          {Object.entries(byStatus).map(([status, n]) => (
            <Badge key={status} variant={STATUS_VARIANT[status] ?? 'neutral'} label={`${status} ${n}`} />
          ))}
        </div>

        {/* No overflow wrapper around the table: any overflow other than visible would clip the
            header tooltips, which open above the header row. */}
        <TableCard title="Every component">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={TH_STYLE}>Component</th>
              <th style={TH_STYLE}>Status</th>
              {CRITERIA.map(([key, { label, description }]) => (
                <th key={key} style={HINT_TH_STYLE}><HeaderHint label={label} description={description} /></th>
              ))}
              <th style={HINT_TH_STYLE}><HeaderHint label={stability.figma.label} description={stability.figma.description} /></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name}>
                <td style={{ ...TD_STYLE, fontWeight: 500 }}>
                  <a
                    href={storyDocsHref(r.category, r.name)}
                    target="_top"
                    title={`Open ${r.name}'s docs page`}
                    style={{ color: 'var(--helix-color-text-neutral)', textDecoration: 'underline' }}
                  >
                    {r.name}
                  </a>
                </td>
                <td style={TD_STYLE}>
                  <Badge variant={STATUS_VARIANT[r.status] ?? 'neutral'} label={r.status} />
                </td>
                {CRITERIA.map(([key]) => (
                  <td key={key} style={TD_STYLE}><Check ok={r.checks[key].pass} details={r.checks[key].details} /></td>
                ))}
                <td style={TD_STYLE}><FigmaMark state={r.figma.state as keyof typeof FIGMA_MARK} details={r.figma.details} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        </TableCard>

        <dl style={{
          display: 'grid',
          gridTemplateColumns: 'auto 8px 1px var(--helix-spacing-s) 1fr',
          rowGap: 'var(--helix-spacing-s)',
          padding: 'var(--helix-spacing-m)',
          marginTop: 'var(--helix-spacing-l)',
          border: '1px solid var(--helix-color-border-neutral-light)',
          borderRadius: 'var(--helix-radius-m)',
        }}>
          <span
            aria-hidden="true"
            style={{
              gridColumn: 3,
              gridRow: `1 / span ${STATUS_LEGEND.length}`,
              background: 'var(--helix-color-border-neutral-light)',
            }}
          />
          {STATUS_LEGEND.flatMap(({ status, description }, i) => [
            <dt key={`${status}-badge`} style={{ gridColumn: 1, gridRow: i + 1, alignSelf: 'center', margin: 0 }}>
              <Badge variant={STATUS_VARIANT[status] ?? 'neutral'} label={status} />
            </dt>,
            <dd
              key={`${status}-desc`}
              style={{ gridColumn: 5, gridRow: i + 1, alignSelf: 'center', margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--helix-color-text-neutral-light)' }}
            >
              {description}
            </dd>,
          ])}
        </dl>
      </div>
    );
  },
};

// Overview: how the status changed, day by day — the same daily values as the Health page
// (_shared/metrics-data.ts). A day with no new run keeps the day before's counts.
const RANGES = { '30': 30, '90': 90, all: Infinity } as const;
function StatusOverTime() {
  const [range, setRange] = useState<keyof typeof RANGES>('30');
  const days = DAYS.slice(-Math.min(DAYS.length, RANGES[range]));
  const categories = days.map(d => shortDate(d.date));
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Status Overview"
        description="How every component's status changed, day by day: how many were stable, beta and draft, and how many were aligned in Figma. A day with no new run of pnpm verify:stable keeps the counts of the day before."
      />
      <Card header={<CardTitle title="Components by status" actions={<SegmentedControl label="Range" value={range} onChange={v => setRange(v as keyof typeof RANGES)} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'All' }]} />} />}>
        <Chart variant="stacked-bar" label="Components by status, by day" description="How many components were stable, beta and draft each day." categories={categories}
          series={['stable', 'beta', 'draft'].map(k => ({ name: k[0]!.toUpperCase() + k.slice(1), data: days.map(d => d.components?.[k] ?? null) }))} />
      </Card>
      <Card header="Figma Alignment">
        <Chart variant="stacked-bar" label="Components in Figma, by day" description="How many components were aligned with code in Figma, drifted (changed in code since) or not in Figma yet, each day. Layout components aren't required in Figma." categories={categories}
          series={[['synced', 'Aligned'], ['stale', 'Drifted'], ['missing', 'Not in Figma']].map(([k, name]) => ({ name: name!, data: days.map(d => d.figma ? d.figma[k!] ?? 0 : null) }))} />
      </Card>
    </div>
  );
}

export const Overview: Story = { render: () => <StatusOverTime /> };
