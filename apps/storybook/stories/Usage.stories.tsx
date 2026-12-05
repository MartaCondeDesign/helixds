import type { Meta, StoryObj } from '@storybook/react';
import type * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconChevronDown, IconSearch } from '@tabler/icons-react';
import { Badge, Input, Tooltip } from '@helixds/react';
import type { BadgeVariant } from '@helixds/react';
import { StoryHeader } from './_shared/StoryHeader';
import manifest from '../../../contracts/manifest.json';

const meta: Meta = {
  title: 'Data/Usage',
  parameters: { layout: 'padded' },
};
// Overview (the table) and Graph (one component at a time, drawn) read the same manifest data.
// One vocabulary on both: a component Uses (Subcomponents, Nested instances, Slots, In examples) and is
// Used by (Components, Indirect, Compositions, In examples). Never "usage" or "dependencies" on their own.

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
  { term: 'Uses', description: 'Nested instances — other components its own code renders (×N times) or imports without rendering (code: a context or helper) — and Slots: what a prop of it takes as content (from the contract’s figma.childProps).' },
  { term: 'Used by', description: 'The other side: the components whose code renders this one or take it in a slot.' },
  { term: 'In examples', description: 'Other components’ stories that show it — documentation, not a real use, so it isn’t counted in Uses or Used by.' },
  { term: 'Compositions', description: 'Pages and Patterns stories that compose it.' },
  { term: 'Impact', description: 'Every component a change to this one reaches: Used by, directly and indirectly (through another component). A stable one drops to beta until re-verified (ADR-018).' },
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
          title="Usage"
          description={`What each of the ${rows.length} components uses and what it is used by — read from the code, the contracts and the stories by pnpm docs:manifest (contracts/manifest.json), nothing here is hand-written. Before changing a component, check its Impact: those are the components the change reaches.`}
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


// ── Graph — one component in the middle, what it uses to the left, what it is used by to the right ──
// Two encodings, one for each question (as in Nathan Curtis's graphs):
//   what a chip IS → the chip's background: component, subcomponent or composition (chart.series-*-light);
//   how it's RELATED → the line's pattern: instance (solid), slot (dashed), example (round dots), one neutral color.
// Every chip also sits under a group title that names the relationship, so neither color nor pattern is the only cue
// (WCAG 1.4.1). Every arrow points at the component being used.

type EdgeKind = 'instance' | 'part' | 'slot' | 'indirect' | 'composition' | 'example';
type NodeType = 'component' | 'subcomponent' | 'composition';

const LINE_COLOR = 'var(--helix-color-icon-neutral-light)';

// The line answers only HOW it's related — three kinds, never what the chip is (that's its background). A
// subcomponent, a composition or an indirect user is rendered by code, so its line is an instance line.
type Relation = 'instance' | 'slot' | 'example';
const EDGE: Record<Relation, { label: string; dash?: string; description: string }> = {
  instance: { label: 'Instance', description: 'rendered by code (or imported) — nested, as a part, in a composition, or through another component' },
  slot:     { label: 'Slot',     dash: '8 5', description: 'a prop takes it as content (figma.childProps)' },
  example:  { label: 'Example',  dash: '0.1 5', description: 'only shown in a story — doesn’t count as a use' },
};
const relationOf = (kind: EdgeKind): Relation => kind === 'slot' ? 'slot' : kind === 'example' ? 'example' : 'instance';

const NODE_TYPE: Record<NodeType, { label: string; color: string; description: string }> = {
  // color = the chip's background: a soft tint of its hue; text on it is text.neutral (>=8:1 in both themes).
  component:    { label: 'Component',    color: 'var(--helix-color-chart-series-1-light)', description: 'a Helix component, with its own contract and page' },
  subcomponent: { label: 'Subcomponent', color: 'var(--helix-color-chart-series-8-light)', description: 'a part that only exists inside its component (MenuItem in Menu)' },
  composition:  { label: 'Composition',  color: 'var(--helix-color-chart-series-9-light)', description: 'a page or pattern built from components (Team Dashboard, Form)' },
};
const typeOf = (kind: EdgeKind): NodeType => kind === 'part' ? 'subcomponent' : kind === 'composition' ? 'composition' : 'component';

type Node = { key: string; name: string; kind: EdgeKind; note?: string; detail?: string; link: boolean };
type Group = { title: string; nodes: Node[] };

const byName = new Map(rows.map(r => [r.name, r]));

/** A component that is both rendered by the code and taken in a slot is one node, under Nested instances —
 *  never twice. The chip shows only ×N; which props are slots goes in its title. */
function codeNodes(side: string, instances: Edge[], slots: SlotEdge[]): Node[] {
  return merged(instances, slots).map(({ name }) => {
    const instance = instances.find(e => e.component === name);
    const props = slots.find(e => e.component === name)?.props ?? [];
    const note = instance && instance.count > 1 ? `(${instance.count})` : undefined;
    return { key: `${side}-${name}`, name, kind: instance ? 'instance' : 'slot', note, detail: props.length ? `slot: ${props.join(', ')}` : undefined, link: true };
  });
}

/** Indirect users: in Impact but not using it directly — with the direct user they go through. */
function indirectNodes(r: Row): Node[] {
  const direct = new Set([...r.dependents.instances, ...r.dependents.slots].map(e => e.component));
  return r.impact.filter(n => !direct.has(n)).map(n => {
    const via = r.impact.find(d => d !== n && (byName.get(d)?.impact ?? []).includes(n) && direct.has(d))
      ?? r.impact.find(d => d !== n && (byName.get(d)?.impact ?? []).includes(n));
    return { key: `indirect-${n}`, name: n, kind: 'indirect' as const, detail: via ? `through ${via}` : undefined, link: true };
  });
}

function groupsFor(r: Row): { left: Group[]; right: Group[] } {
  const code = codeNodes('uses', r.dependsOn.instances, r.dependsOn.slots);
  return {
    left: [
      { title: 'Subcomponents', nodes: r.subcomponents.map(name => ({ key: `part-${name}`, name, kind: 'part' as const, link: false })) },
      { title: 'Nested instances', nodes: code.filter(n => n.kind === 'instance') },
      { title: 'Slots', nodes: code.filter(n => n.kind === 'slot') },
      { title: 'In examples', nodes: r.dependsOn.examples.map(e => ({ key: `ex-${e.component}`, name: e.component, kind: 'example' as const, note: e.count > 1 ? `(${e.count})` : undefined, link: true })) },
    ].filter(g => g.nodes.length),
    right: [
      { title: 'Components', nodes: codeNodes('usedby', r.dependents.instances, r.dependents.slots) },
      { title: 'Indirect', nodes: indirectNodes(r) },
      { title: 'Compositions', nodes: r.dependents.compositions.map(c => ({ key: `page-${c.title}`, name: c.title.replace(/^Pages\//, ''), kind: 'composition' as const, note: c.count > 1 ? `(${c.count})` : undefined, link: false })) },
      { title: 'In examples', nodes: r.dependents.examples.map(e => ({ key: `shown-${e.component}`, name: e.component, kind: 'example' as const, link: true })) },
    ].filter(g => g.nodes.length),
  };
}

const graphHref = (name: string) => `/?path=/story/data-usage--graph&args=component:${name}`;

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

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const LEGEND_HEADING_STYLE: React.CSSProperties = { gridColumn: '1 / -1', fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--helix-color-text-neutral-light)' };
const LEGEND_TERM_STYLE: React.CSSProperties = { margin: 0, display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)', fontWeight: 600, color: 'var(--helix-color-text-neutral)' };
const LEGEND_DESC_STYLE: React.CSSProperties = { margin: 0, color: 'var(--helix-color-text-neutral-light)' };

/** The chip, with its count (N) outside it, after the name — the ref is on the pair, so a line starts after the count. */
function Chip({ node, onPick, refFor }: { node: Node; onPick: (name: string) => void; refFor: (el: HTMLElement | null) => void }) {
  const style: React.CSSProperties = { ...CHIP_STYLE, background: NODE_TYPE[typeOf(node.kind)].color, borderColor: NODE_TYPE[typeOf(node.kind)].color };
  const chip = !node.link
    ? <span title={node.detail} style={style}>{node.name}</span>
    : (
      <a
        href={graphHref(node.name)}
        target="_top"
        title={`Show what ${node.name} uses and is used by${node.detail ? ` (${node.detail})` : ''}`}
        style={style}
        onClick={e => { e.preventDefault(); onPick(node.name); }}
      >
        {node.name}
      </a>
    );
  return (
    <span ref={refFor} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--helix-spacing-2xs)' }}>
      {chip}
      {node.note && <span style={{ fontSize: 13, color: 'var(--helix-color-text-neutral-light)' }}>{node.note}</span>}
    </span>
  );
}

const GROUP_TITLE_STYLE: React.CSSProperties = {
  margin: 0,
  marginBottom: 'var(--helix-spacing-xs)',
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--helix-color-text-neutral)',
};

function Column({ heading, groups, align, onPick, refFor, emptyText }: {
  heading: string; groups: Group[]; align: 'start' | 'end'; onPick: (name: string) => void;
  refFor: (key: string) => (el: HTMLElement | null) => void; emptyText: string;
}) {
  const title = <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--helix-color-text-neutral)', textAlign: align }}>{heading}</h2>;
  if (!groups.length) return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-xs)' }}>{title}<p style={{ margin: 0, fontSize: 13, color: 'var(--helix-color-text-neutral-light)', textAlign: align }}>{emptyText}</p></div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)' }}>
      {title}
      {groups.map(g => (
        <section key={g.title} aria-label={`${g.title} (${g.nodes.length})`}>
          <h3 style={{ ...GROUP_TITLE_STYLE, textAlign: align }}>
            {g.title} <span style={{ fontWeight: 400, color: 'var(--helix-color-text-neutral-light)' }}>({g.nodes.length})</span>
          </h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', alignItems: align === 'start' ? 'flex-start' : 'flex-end', gap: 'var(--helix-spacing-2xs)' }}>
            {g.nodes.map(n => <li key={n.key}><Chip node={n} onPick={onPick} refFor={refFor(n.key)} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** One box of the card: the number, the relationship (Uses / Used by) and, under it, which group it counts. */
function Stat({ value, label, detail, hint }: { value: number; label: string; detail: string; hint: string }) {
  return (
    <div title={hint} style={{ padding: 'var(--helix-spacing-xs)', border: '1px solid var(--helix-color-border-neutral-light)', borderRadius: 'var(--helix-radius-m)', background: 'var(--helix-color-fill-page)' }}>
      <div style={{ fontSize: 24, fontWeight: 700, lineHeight: '28px', color: 'var(--helix-color-text-neutral)' }}>{value}</div>
      <div style={{ fontSize: 12, lineHeight: '16px', fontWeight: 600, color: 'var(--helix-color-text-neutral)' }}>{label}</div>
      <div style={{ fontSize: 12, lineHeight: '16px', color: 'var(--helix-color-text-neutral-light)' }}>{detail}</div>
    </div>
  );
}

type Path = { key: string; d: string; kind: EdgeKind; arrow: boolean };

function DependencyGraph({ initial }: { initial: string }) {
  const [name, setName] = useState(byName.has(initial) ? initial : rows[0]!.name);
  useEffect(() => { if (byName.has(initial)) setName(initial); }, [initial]);
  const [query, setQuery] = useState(name);
  useEffect(() => { setQuery(name); }, [name]);
  const r = byName.get(name)!;
  // Used by on the left, Uses on the right: read left to right, what uses it → it → what it uses.
  const { left: usesGroups, right: usedByGroups } = groupsFor(r);
  const left = usedByGroups, right = usesGroups;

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
          // Whoever uses it → the card: the arrow lands on the card.
          const x1 = b.right - origin.left + 6, x2 = c.left - origin.left - 6, k = (x2 - x1) / 2;
          next.push({ key: n.key, kind: n.kind, arrow: true, d: `M ${x1} ${y} C ${x1 + k} ${y}, ${x2 - k} ${cy}, ${x2} ${cy}` });
        } else {
          // The card → what it uses: the arrow lands on the chip.
          const x1 = c.right - origin.left, x2 = b.left - origin.left - 6, k = (x2 - x1) / 2;
          next.push({ key: n.key, kind: n.kind, arrow: true, d: `M ${x1} ${cy} C ${x1 + k} ${cy}, ${x2 - k} ${y}, ${x2} ${y}` });
        }
      }
      setPaths(next);
    };
    draw();
    const observer = new ResizeObserver(draw);
    if (stage.current) observer.observe(stage.current);
    return () => observer.disconnect();
  }, [name]);

  // Uses counts every part it's built from: its subcomponents plus the components its code or slots put inside it.
  const uses = r.subcomponents.length + new Set([...r.dependsOn.instances, ...r.dependsOn.slots].map(e => e.component)).size;
  const usedBy = new Set([...r.dependents.instances, ...r.dependents.slots].map(e => e.component)).size;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--helix-spacing-m)', marginBottom: 'var(--helix-spacing-xl)' }}>
        {/* Searchable select: type to filter, or click to pick from the list (a native <datalist>). The field
            empties on focus so the whole list shows; the current component stays as the placeholder. */}
        {/* Chrome draws its own datalist arrow next to the field's chevron — hide it, the chevron already says it. */}
        <style>{'.usage-search input::-webkit-calendar-picker-indicator { display: none !important; }'}</style>
        <Input
          className="usage-search"
          label="Component"
          icon={IconSearch}
          iconEnd={IconChevronDown}
          list="usage-components"
          autoComplete="off"
          placeholder={name}
          value={query}
          onFocus={() => setQuery('')}
          onBlur={() => setQuery(name)}
          onChange={e => {
            setQuery(e.target.value);
            const match = rows.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
            if (match) { setName(match.name); (e.target as HTMLInputElement).blur(); }
          }}
        />
        <datalist id="usage-components">
          {[...rows].sort((a, b) => a.name.localeCompare(b.name)).map(x => <option key={x.name} value={x.name} />)}
        </datalist>
      </div>

      <div ref={stage} style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 440px minmax(0, 1fr)', alignItems: 'center', columnGap: 'var(--helix-spacing-layout-xl)' }}>
        <svg aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
          <defs>
            {(['instance'] as const).map(kind => (
              <marker key={kind} id={`dep-arrow-${kind}`} viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
                <path d="M 2 1 L 9 5 L 2 9" fill="none" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: LINE_COLOR }} />
              </marker>
            ))}
          </defs>
          {paths.map(p => (
            <path
              key={p.key}
              d={p.d}
              fill="none"
              strokeWidth={p.kind === 'example' ? 2 : 1.5}
              strokeDasharray={EDGE[relationOf(p.kind)].dash}
              strokeLinecap="round"
              markerEnd={p.arrow ? "url(#dep-arrow-instance)" : undefined}
              style={{ stroke: LINE_COLOR }}
            />
          ))}
        </svg>

        <Column heading="Used by" groups={left} align="start" onPick={setName} refFor={refFor} emptyText="Not used by any other component." />

        <div ref={card} role="group" aria-label={`${r.name} — component`} style={{
          position: 'relative',
          padding: 'var(--helix-spacing-m)',
          border: '1px solid var(--helix-color-border-neutral)',
          borderRadius: 'var(--helix-radius-l)',
          background: 'var(--helix-color-fill-surface)',
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--helix-color-text-neutral-light)' }}>Component</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--helix-spacing-xs)', marginTop: 'var(--helix-spacing-2xs)' }}>
            <a href={docsHref(r.name)} target="_top" title={`Open ${r.name}'s docs page`} style={{ ...LINK_STYLE, textDecoration: 'none', fontFamily: CHIP_STYLE.fontFamily, fontSize: 22, fontWeight: 700 }}>{r.name}</a>
            <Badge variant={STATUS_VARIANT[r.status] ?? 'neutral'} label={r.status} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--helix-spacing-2xs)', marginTop: 'var(--helix-spacing-m)' }}>
            {/* Each box is a sentence: the number, then what it counts — same order as the graph, left to right. */}
            <Stat value={usedBy + r.dependents.compositions.length} label="Used directly" detail="by components and compositions" hint="Used by → Components + Compositions" />
            <Stat value={r.impact.length - usedBy} label="Used indirectly" detail="via another component" hint="Used by → Indirect" />
            <Stat value={uses} label="Uses" detail="parts inside it" hint="Uses → Subcomponents + Nested instances + Slots" />
          </div>
        </div>

        <Column heading="Uses" groups={right} align="end" onPick={setName} refFor={refFor} emptyText="Doesn’t use any other component." />
      </div>

      {r.impact.length > 0 && (
        <p style={{ margin: 0, marginTop: 'var(--helix-spacing-xl)', fontSize: 13, lineHeight: 1.5, color: 'var(--helix-color-text-neutral-light)' }}>
          <strong style={{ color: 'var(--helix-color-text-neutral)' }}>Changing {r.name} reaches {r.impact.length} component{r.impact.length > 1 ? 's' : ''} ({usedBy} direct + {r.impact.length - usedBy} indirect):</strong> <Names items={r.impact.map(n => ({ name: n }))} />
        </p>
      )}

      {/* Same layout as the Overview legend: the term on the left, what it means on the right — first what a chip is
          (its border color), then how it's related (the line's pattern). */}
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
        <div style={LEGEND_HEADING_STYLE}>What it is — the chip’s background</div>
        {(Object.keys(NODE_TYPE) as NodeType[]).flatMap(type => [
          <dt key={`${type}-t`} style={LEGEND_TERM_STYLE}>
            <span style={{ ...CHIP_STYLE, background: NODE_TYPE[type].color, borderColor: NODE_TYPE[type].color }}>{NODE_TYPE[type].label}</span>
          </dt>,
          <dd key={`${type}-d`} style={LEGEND_DESC_STYLE}>{capitalize(NODE_TYPE[type].description)}.</dd>,
        ])}
        <div style={{ ...LEGEND_HEADING_STYLE, marginTop: 'var(--helix-spacing-xs)' }}>How it’s related — the line</div>
        {(Object.keys(EDGE) as Relation[]).flatMap(kind => [
          <dt key={`${kind}-t`} style={LEGEND_TERM_STYLE}>
            <svg width="40" height="8" aria-hidden="true" style={{ flex: 'none' }}>
              <line x1="2" y1="4" x2="38" y2="4" strokeWidth={kind === 'example' ? 2.5 : 2} strokeLinecap="round" strokeDasharray={EDGE[kind].dash} style={{ stroke: LINE_COLOR }} />
            </svg>
            {EDGE[kind].label}
          </dt>,
          <dd key={`${kind}-d`} style={LEGEND_DESC_STYLE}>{capitalize(EDGE[kind].description)}.</dd>,
        ])}
        <div style={{ ...LEGEND_HEADING_STYLE, marginTop: 'var(--helix-spacing-xs)' }}>Reading it</div>
        <dt style={LEGEND_TERM_STYLE}>(N)</dt>
        <dd style={LEGEND_DESC_STYLE}>How many times it’s used, shown only when it’s more than once.</dd>
        <dt style={LEGEND_TERM_STYLE}>Arrows</dt>
        <dd style={LEGEND_DESC_STYLE}>Every arrow points at the component being used.</dd>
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
        title="Usage graph"
        description="One component at a time: what it is used by to the left, what it uses to the right. Search or pick a component, or click one in the graph to move to it — same data as the table, from contracts/manifest.json."
      />
      <DependencyGraph initial={component as string} />
    </div>
  ),
};
