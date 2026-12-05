import type { Meta, StoryObj } from '@storybook/react';
import type * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconLayoutDashboard } from '@tabler/icons-react';
import { Badge, Icon, Select, Tooltip } from '@helixds/react';
import type { BadgeVariant } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import manifest from '../../../contracts/manifest.json';

const meta: Meta = {
  title: 'Data/Dependencies',
  parameters: { layout: 'padded' },
};
// Overview (the table) and Graph (one component at a time, drawn) read the same manifest data.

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


// ── Graph — one component in the middle, what it depends on to the left, what depends on it to the right ──
// Every arrow points at the component being depended upon. Each relationship has its own color AND its own line
// pattern (never color alone, WCAG 1.4.1); the colors are the categorical chart tokens, which meet 3:1 on the page
// in both themes.

type EdgeKind = 'instance' | 'slot' | 'example' | 'composition' | 'part';

const EDGE: Record<EdgeKind, { label: string; color: string; dash?: string; description: string }> = {
  instance:    { label: 'instance',    color: 'var(--helix-color-chart-series-1)', description: 'its code renders it or imports it' },
  slot:        { label: 'slot',        color: 'var(--helix-color-chart-series-2)', dash: '10 4', description: 'a prop takes it as content (figma.childProps)' },
  example:     { label: 'example',     color: 'var(--helix-color-chart-series-6)', dash: '4 4', description: 'shown in a story, not used by the code' },
  composition: { label: 'composition', color: 'var(--helix-color-chart-series-3)', dash: '1 5', description: 'a Pages or Patterns story composes it' },
  part:        { label: 'subcomponent', color: 'var(--helix-color-border-neutral-dark)', description: 'a part of it, not a component of its own' },
};

type Node = { key: string; name: string; kind: EdgeKind; note?: string; detail?: string; link: boolean };
type Group = { title: string; nodes: Node[] };

const byName = new Map(rows.map(r => [r.name, r]));

/** Instance and slot edges to the same component become one node — drawn as instance when its code renders it.
 *  The chip shows only ×N; which props are slots goes in its title. */
function codeNodes(side: string, instances: Edge[], slots: SlotEdge[]): Node[] {
  return merged(instances, slots).map(({ name }) => {
    const instance = instances.find(e => e.component === name);
    const props = slots.find(e => e.component === name)?.props ?? [];
    // The chip only says how many times it's used, and only when it's more than once; the line says how.
    const note = instance && instance.count > 1 ? `×${instance.count}` : undefined;
    return { key: `${side}-${name}`, name, kind: instance ? 'instance' : 'slot', note, detail: props.length ? `slot: ${props.join(', ')}` : undefined, link: true };
  });
}

function groupsFor(r: Row): { left: Group[]; right: Group[] } {
  return {
    left: [
      { title: 'Uses', nodes: codeNodes('uses', r.dependsOn.instances, r.dependsOn.slots) },
      { title: 'Subcomponents', nodes: r.subcomponents.map(name => ({ key: `part-${name}`, name, kind: 'part' as const, link: false })) },
      { title: 'In its examples', nodes: r.dependsOn.examples.map(e => ({ key: `ex-${e.component}`, name: e.component, kind: 'example' as const, note: e.count > 1 ? `×${e.count}` : undefined, link: true })) },
    ].filter(g => g.nodes.length),
    right: [
      { title: 'Used by', nodes: codeNodes('usedby', r.dependents.instances, r.dependents.slots) },
      { title: 'Shown in examples of', nodes: r.dependents.examples.map(e => ({ key: `shown-${e.component}`, name: e.component, kind: 'example' as const, link: true })) },
      { title: 'In compositions', nodes: r.dependents.compositions.map(c => ({ key: `page-${c.title}`, name: c.title.replace(/^Pages\//, ''), kind: 'composition' as const, note: c.count > 1 ? `×${c.count}` : undefined, link: false })) },
    ].filter(g => g.nodes.length),
  };
}

const graphHref = (name: string) => `/?path=/story/data-dependencies--graph&args=component:${name}`;

const CHIP_STYLE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 'var(--helix-spacing-2xs)',
  padding: 'var(--helix-spacing-3xs) var(--helix-spacing-xs)',
  border: '1px solid var(--helix-color-border-neutral)',
  borderRadius: 'var(--helix-radius-full)',
  background: 'var(--helix-color-fill-surface)',
  color: 'var(--helix-color-text-neutral)',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: '20px',
  whiteSpace: 'nowrap',
  textDecoration: 'none',
};

function Chip({ node, onPick, refFor }: { node: Node; onPick: (name: string) => void; refFor: (el: HTMLElement | null) => void }) {
  const marker = (
    <svg width="8" height="8" aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx="4" cy="4" r="4" style={{ fill: EDGE[node.kind].color }} />
    </svg>
  );
  const content = (
    <>
      {node.kind === 'composition' && <Icon icon={IconLayoutDashboard} size={14} />}
      <span>{node.name}</span>
      {marker}
      {node.note && <span style={{ color: 'var(--helix-color-text-neutral-light)' }}>{node.note}</span>}
    </>
  );
  const style: React.CSSProperties = {
    ...CHIP_STYLE,
    ...(node.kind === 'part' ? { borderStyle: 'dashed', fontStyle: 'italic' } : {}),
  };
  if (!node.link) return <span ref={refFor} title={node.detail} style={style}>{content}</span>;
  return (
    <a
      ref={refFor}
      href={graphHref(node.name)}
      target="_top"
      title={`Show ${node.name}'s dependencies${node.detail ? ` (${node.detail})` : ''}`}
      style={style}
      onClick={e => { e.preventDefault(); onPick(node.name); }}
    >
      {content}
    </a>
  );
}

const GROUP_TITLE_STYLE: React.CSSProperties = {
  margin: 0,
  paddingBottom: 'var(--helix-spacing-2xs)',
  marginBottom: 'var(--helix-spacing-xs)',
  borderBottom: '1px solid var(--helix-color-border-neutral-light)',
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--helix-color-text-neutral)',
};

function Column({ groups, align, onPick, refFor, emptyText }: {
  groups: Group[]; align: 'start' | 'end'; onPick: (name: string) => void;
  refFor: (key: string) => (el: HTMLElement | null) => void; emptyText: string;
}) {
  if (!groups.length) return <p style={{ margin: 0, fontSize: 13, color: 'var(--helix-color-text-neutral-light)', textAlign: align }}>{emptyText}</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)' }}>
      {groups.map(g => (
        <section key={g.title} aria-label={`${g.title} (${g.nodes.length})`}>
          <h3 style={{ ...GROUP_TITLE_STYLE, textAlign: align }}>
            {g.title} <span style={{ fontWeight: 400, color: 'var(--helix-color-text-neutral-light)' }}>{g.nodes.length}</span>
          </h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', alignItems: align === 'start' ? 'flex-start' : 'flex-end', gap: 'var(--helix-spacing-2xs)' }}>
            {g.nodes.map(n => <li key={n.key}><Chip node={n} onPick={onPick} refFor={refFor(n.key)} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div style={{ fontSize: 24, fontWeight: 700, lineHeight: '28px', color: 'var(--helix-color-text-neutral)' }}>{value}</div>
      <div style={{ fontSize: 12, lineHeight: '16px', color: 'var(--helix-color-text-neutral-light)' }}>{label}</div>
    </div>
  );
}

type Path = { key: string; d: string; kind: EdgeKind; arrow: boolean };

function DependencyGraph({ initial }: { initial: string }) {
  const [name, setName] = useState(byName.has(initial) ? initial : rows[0]!.name);
  useEffect(() => { if (byName.has(initial)) setName(initial); }, [initial]);
  const r = byName.get(name)!;
  const { left, right } = groupsFor(r);

  const stage = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const chips = useRef(new Map<string, HTMLElement>());
  const refFor = (key: string) => (el: HTMLElement | null) => { if (el) chips.current.set(key, el); else chips.current.delete(key); };
  const [paths, setPaths] = useState<Path[]>([]);

  // Curves are measured from the laid-out chips, so they follow any width, font or theme.
  useLayoutEffect(() => {
    const draw = () => {
      if (!stage.current || !card.current) return;
      const origin = stage.current.getBoundingClientRect();
      const c = card.current.getBoundingClientRect();
      const cy = c.top - origin.top + c.height / 2;
      const next: Path[] = [];
      const sides = [...left.flatMap(g => g.nodes.map(n => ({ n, side: 'left' as const }))), ...right.flatMap(g => g.nodes.map(n => ({ n, side: 'right' as const })))];
      for (const { n, side } of sides) {
        const el = chips.current.get(n.key);
        if (!el) continue;
        const b = el.getBoundingClientRect();
        const y = b.top - origin.top + b.height / 2;
        if (side === 'left') {
          // Card → what it depends on: the arrow lands on the chip.
          const x1 = c.left - origin.left, x2 = b.right - origin.left + 6, k = (x1 - x2) / 2;
          next.push({ key: n.key, kind: n.kind, arrow: n.kind !== 'part', d: `M ${x1} ${cy} C ${x1 - k} ${cy}, ${x2 + k} ${y}, ${x2} ${y}` });
        } else {
          // Whoever depends on it → the card: the arrow lands on the card.
          const x1 = b.left - origin.left, x2 = c.right - origin.left + 6, k = (x1 - x2) / 2;
          next.push({ key: n.key, kind: n.kind, arrow: true, d: `M ${x1} ${y} C ${x1 - k} ${y}, ${x2 + k} ${cy}, ${x2} ${cy}` });
        }
      }
      setPaths(next);
    };
    draw();
    const observer = new ResizeObserver(draw);
    if (stage.current) observer.observe(stage.current);
    return () => observer.disconnect();
  }, [name]);

  const uses = new Set([...r.dependsOn.instances, ...r.dependsOn.slots].map(e => e.component)).size;
  const usedBy = new Set([...r.dependents.instances, ...r.dependents.slots].map(e => e.component)).size;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--helix-spacing-m)', marginBottom: 'var(--helix-spacing-xl)' }}>
        <Select
          label="Component"
          value={name}
          onChange={setName}
          options={[...rows].sort((a, b) => a.name.localeCompare(b.name)).map(x => ({ value: x.name, label: x.name }))}
        />
      </div>

      <div ref={stage} style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px minmax(0, 1fr)', alignItems: 'center', columnGap: 'var(--helix-spacing-layout-xl)' }}>
        <svg aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
          <defs>
            {(Object.keys(EDGE) as EdgeKind[]).map(kind => (
              <marker key={kind} id={`dep-arrow-${kind}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: EDGE[kind].color }} />
              </marker>
            ))}
          </defs>
          {paths.map(p => (
            <path
              key={p.key}
              d={p.d}
              fill="none"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeDasharray={EDGE[p.kind].dash}
              markerEnd={p.arrow ? `url(#dep-arrow-${p.kind})` : undefined}
              style={{ stroke: EDGE[p.kind].color }}
            />
          ))}
        </svg>

        <Column groups={left} align="start" onPick={setName} refFor={refFor} emptyText="Depends on no other component." />

        <div ref={card} role="group" aria-label={`${r.name} — component`} style={{
          position: 'relative',
          padding: 'var(--helix-spacing-m)',
          border: '1px solid var(--helix-color-border-neutral)',
          borderRadius: 'var(--helix-radius-l)',
          background: 'var(--helix-color-fill-surface)',
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--helix-color-text-neutral-light)' }}>Component</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--helix-spacing-xs)', marginTop: 'var(--helix-spacing-2xs)' }}>
            <a href={docsHref(r.name)} target="_top" title={`Open ${r.name}'s docs page`} style={{ ...LINK_STYLE, fontFamily: CHIP_STYLE.fontFamily, fontSize: 22, fontWeight: 700 }}>{r.name}</a>
            <Badge variant={STATUS_VARIANT[r.status] ?? 'neutral'} label={r.status} />
          </div>
          {r.subcomponents.length > 0 && (
            <div style={{ marginTop: 'var(--helix-spacing-xs)', fontSize: 12, color: 'var(--helix-color-text-neutral-light)' }}>
              {r.subcomponents.length} subcomponent{r.subcomponents.length > 1 ? 's' : ''}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--helix-spacing-s)', marginTop: 'var(--helix-spacing-m)', paddingTop: 'var(--helix-spacing-m)', borderTop: '1px solid var(--helix-color-border-neutral-light)' }}>
            <Stat value={uses} label="Uses" />
            <Stat value={usedBy} label="Used by" />
            <Stat value={r.impact.length} label="Impact" />
          </div>
        </div>

        <Column groups={right} align="end" onPick={setName} refFor={refFor} emptyText="No other component, story or page uses it." />
      </div>

      {r.impact.length > 0 && (
        <p style={{ margin: 0, marginTop: 'var(--helix-spacing-xl)', fontSize: 13, lineHeight: 1.5, color: 'var(--helix-color-text-neutral-light)' }}>
          <strong style={{ color: 'var(--helix-color-text-neutral)' }}>Impacts {r.impact.length} component{r.impact.length > 1 ? 's' : ''}:</strong> <Names items={r.impact.map(n => ({ name: n }))} />
        </p>
      )}

      {/* Same layout as the Overview legend: the term on the left, what it means on the right. Each term shows the
          line it's drawn with and the dot its chips carry — the same color, so the dot ties a chip to its line. */}
      <dl style={{
        display: 'grid',
        gridTemplateColumns: 'auto 1fr',
        alignItems: 'center',
        columnGap: 'var(--helix-spacing-m)',
        rowGap: 'var(--helix-spacing-s)',
        padding: 'var(--helix-spacing-m)',
        margin: 0,
        marginTop: 'var(--helix-spacing-l)',
        border: '1px solid var(--helix-color-border-neutral-light)',
        borderRadius: 'var(--helix-radius-m)',
        fontSize: 13,
        lineHeight: 1.5,
      }}>
        {(Object.keys(EDGE) as EdgeKind[]).flatMap(kind => [
          <dt key={`${kind}-t`} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)', fontWeight: 600, color: 'var(--helix-color-text-neutral)' }}>
            <svg width="28" height="8" aria-hidden="true" style={{ flex: 'none' }}>
              <line x1="1" y1="4" x2="27" y2="4" strokeWidth={1.5} strokeLinecap="round" strokeDasharray={EDGE[kind].dash} style={{ stroke: EDGE[kind].color }} />
            </svg>
            <svg width="8" height="8" aria-hidden="true" style={{ flex: 'none' }}>
              <circle cx="4" cy="4" r="4" style={{ fill: EDGE[kind].color }} />
            </svg>
            {kind === 'composition' && <Icon icon={IconLayoutDashboard} size={14} />}
            {EDGE[kind].label}
          </dt>,
          <dd key={`${kind}-d`} style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>{EDGE[kind].description.charAt(0).toUpperCase() + EDGE[kind].description.slice(1)}.</dd>,
        ])}
        <dt style={{ margin: 0, fontWeight: 600, color: 'var(--helix-color-text-neutral)' }}>×N</dt>
        <dd style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>How many times it’s used, shown only when it’s more than once.</dd>
        <dt style={{ margin: 0, fontWeight: 600, color: 'var(--helix-color-text-neutral)' }}>Arrows</dt>
        <dd style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>Every arrow points at the component being depended upon.</dd>
      </dl>
    </div>
  );
}

export const Graph: Story = {
  args: { component: 'Button' },
  argTypes: {
    component: { control: 'select', options: [...rows].map(x => x.name).sort((a, b) => a.localeCompare(b)), description: 'The component in the middle' },
  },
  render: ({ component }) => (
    <div>
      <StoryHeader
        title="Dependency graph"
        description="One component at a time: what it depends on to the left, what depends on it to the right. Pick a component, or click one in the graph to move to it — same data as the table, from contracts/manifest.json."
      />
      <DependencyGraph initial={component as string} />
    </div>
  ),
};
