import type { Meta, StoryObj } from '@storybook/react';
import type * as React from 'react';
import { Badge, Tooltip } from '@helixds/react';
import type { BadgeVariant } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import manifest from '../../../contracts/manifest.json';

const meta: Meta = {
  title: 'Data/Dependencies',
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj;

type Edge = { component: string; count: number };
type SlotEdge = { component: string; props: string[] };
type Row = {
  name: string;
  category: string;
  status: string;
  dependsOn: { instances: Edge[]; slots: SlotEdge[]; examples: Edge[] };
  dependents: { instances: Edge[]; slots: SlotEdge[]; examples: Edge[]; compositions: { title: string; count: number }[] };
  subcomponents: string[];
  impact: string[];
};

const rows = (manifest.components as unknown as Row[]).filter(r => r.dependsOn && r.dependents);
const categoryOf = new Map(rows.map(r => [r.name, r.category]));

const STATUS_VARIANT: Record<string, BadgeVariant> = { stable: 'success', beta: 'warning', draft: 'neutral', deprecated: 'danger' };

const LEGEND: { term: string; description: string }[] = [
  { term: 'Uses', description: 'What its own code renders (instance, ×N times) or imports without rendering (code — a context or helper), plus what a prop of it takes as content (slot, from the contract’s figma.childProps).' },
  { term: 'Used by', description: 'The same edges seen from the other side: the components whose code renders this one or take it in a slot.' },
  { term: 'In examples', description: 'Other components’ stories that show it — documentation, not a dependency of the code.' },
  { term: 'Pages', description: 'Pages and Patterns stories that compose it.' },
  { term: 'Impact', description: 'Every component a change to this one reaches, following Used by transitively. A stable one drops to beta until re-verified (ADR-018).' },
];

// Same id sanitizer as the Status page: "{Components|Layout}/{Name}" → its docs page.
function docsHref(name: string): string {
  const group = categoryOf.get(name) === 'layout' ? 'layout' : 'components';
  return `/?path=/docs/${group}-${name.toLowerCase()}--docs`;
}

const LINK_STYLE: React.CSSProperties = { color: 'var(--helix-color-text-neutral)', textDecoration: 'underline' };
const NOTE_STYLE: React.CSSProperties = { color: 'var(--helix-color-text-neutral-light)' };

function Name({ name }: { name: string }) {
  return <a href={docsHref(name)} target="_top" title={`Open ${name}'s docs page`} style={LINK_STYLE}>{name}</a>;
}

/** A comma-separated list of components, each linked, with an optional note after the name (×2, slot · actions…). */
function Names({ items }: { items: { name: string; note?: string }[] }) {
  if (!items.length) return <span style={NOTE_STYLE}>—</span>;
  return (
    <span>
      {items.map(({ name, note }, i) => (
        <span key={`${name}-${i}`}>
          {i > 0 && ', '}
          <Name name={name} />
          {note && <span style={NOTE_STYLE}> {note}</span>}
        </span>
      ))}
    </span>
  );
}

/** One entry per component: its instance count (×N, or "code" when it's only imported) and the slot props it fills. */
function merged(instances: Edge[], slots: SlotEdge[]) {
  const byName = new Map<string, { count?: number; props: string[] }>();
  for (const e of instances) byName.set(e.component, { count: e.count, props: [] });
  for (const e of slots) {
    const entry = byName.get(e.component) ?? { props: [] };
    entry.props.push(...e.props);
    byName.set(e.component, entry);
  }
  return [...byName].sort(([a], [b]) => a.localeCompare(b)).map(([name, { count, props }]) => {
    const notes = [
      count === 0 && !props.length ? 'code' : count !== undefined && count > 1 ? `×${count}` : null,
      props.length ? `slot · ${props.join(', ')}` : null,
    ].filter(Boolean);
    return { name, note: notes.length ? `(${notes.join(' · ')})` : undefined };
  });
}

const uses = (r: Row) => merged(r.dependsOn.instances, r.dependsOn.slots);
const usedBy = (r: Row) => merged(r.dependents.instances, r.dependents.slots);

const TH_STYLE: React.CSSProperties = {
  textAlign: 'left',
  verticalAlign: 'bottom',
  padding: 'var(--helix-spacing-xs) var(--helix-spacing-s)',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--helix-color-text-neutral-lightest)',
  borderBottom: '1px solid var(--helix-color-border-neutral)',
};
const LABEL_STYLE: React.CSSProperties = { textTransform: 'uppercase', letterSpacing: '0.04em' };

const TD_STYLE: React.CSSProperties = {
  verticalAlign: 'top',
  padding: 'var(--helix-spacing-xs) var(--helix-spacing-s)',
  fontSize: 13,
  lineHeight: 1.5,
  borderBottom: '1px solid var(--helix-color-border-neutral-light)',
  color: 'var(--helix-color-text-neutral)',
};

function HeaderHint({ term }: { term: string }) {
  const description = LEGEND.find(l => l.term === term)?.description ?? '';
  return (
    <Tooltip label={description}>
      <span tabIndex={0} style={LABEL_STYLE}>{term}</span>
    </Tooltip>
  );
}

export const Overview: Story = {
  render: () => {
    const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    const topImpact = [...rows].filter(r => r.impact.length).sort((a, b) => b.impact.length - a.impact.length || a.name.localeCompare(b.name)).slice(0, 5);

    return (
      <div>
        <StoryHeader
          title="Dependencies"
          description={`Who uses whom across ${rows.length} components — read from the code, the contracts and the stories by pnpm docs:manifest (contracts/manifest.json), nothing here is hand-written. Before changing a component, check its Impact: those are the components the change reaches.`}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--helix-spacing-2xs)', marginBottom: 'var(--helix-spacing-l)' }}>
          <span style={{ fontSize: 13, color: 'var(--helix-color-text-neutral-light)', marginRight: 'var(--helix-spacing-xs)' }}>Widest impact</span>
          {topImpact.map(r => (
            <Badge key={r.name} variant="info" label={`${r.name} ${r.impact.length}`} />
          ))}
        </div>

        {/* No overflow wrapper: it would clip the header tooltips, which open above the header row. */}
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={TH_STYLE}><span style={LABEL_STYLE}>Component</span></th>
              <th style={TH_STYLE}><span style={LABEL_STYLE}>Status</span></th>
              {LEGEND.map(({ term }) => <th key={term} style={TH_STYLE}><HeaderHint term={term} /></th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map(r => (
              <tr key={r.name}>
                <td style={{ ...TD_STYLE, fontWeight: 500 }}>
                  <Name name={r.name} />
                  {r.subcomponents.length > 0 && (
                    <span style={{ display: 'block', fontSize: 12, fontWeight: 400, ...NOTE_STYLE }}>+ {r.subcomponents.join(', ')}</span>
                  )}
                </td>
                <td style={TD_STYLE}><Badge variant={STATUS_VARIANT[r.status] ?? 'neutral'} label={r.status} /></td>
                <td style={TD_STYLE}><Names items={uses(r)} /></td>
                <td style={TD_STYLE}><Names items={usedBy(r)} /></td>
                <td style={TD_STYLE}><Names items={r.dependents.examples.map(e => ({ name: e.component }))} /></td>
                <td style={TD_STYLE}>
                  {r.dependents.compositions.length
                    ? r.dependents.compositions.map(c => `${c.title.replace(/^Pages\//, '')}${c.count > 1 ? ` ×${c.count}` : ''}`).join(', ')
                    : <span style={NOTE_STYLE}>—</span>}
                </td>
                <td style={TD_STYLE}>
                  {r.impact.length
                    ? <><strong>{r.impact.length}</strong><span style={NOTE_STYLE}> · </span><Names items={r.impact.map(name => ({ name }))} /></>
                    : <span style={NOTE_STYLE}>—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl style={{
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          columnGap: 'var(--helix-spacing-m)',
          rowGap: 'var(--helix-spacing-s)',
          padding: 'var(--helix-spacing-m)',
          marginTop: 'var(--helix-spacing-l)',
          border: '1px solid var(--helix-color-border-neutral-light)',
          borderRadius: 'var(--helix-radius-m)',
          fontSize: 13,
          lineHeight: 1.5,
        }}>
          {LEGEND.flatMap(({ term, description }) => [
            <dt key={`${term}-t`} style={{ margin: 0, fontWeight: 600, color: 'var(--helix-color-text-neutral)' }}>{term}</dt>,
            <dd key={`${term}-d`} style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>{description}</dd>,
          ])}
        </dl>
      </div>
    );
  },
};
