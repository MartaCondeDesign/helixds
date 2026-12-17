import type { Meta, StoryObj } from '@storybook/react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Card, Chart, IconButton, Select, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import timelineHtml from '../../../quality/agent-timeline.html?raw';
import rawSpeed from '../../../quality/agent-speed.json';
import { StoryHeader } from './_shared/StoryHeader';
import { StatCard } from './_shared/StatCard';
import { minSec } from './_shared/metrics-data';
import { TableCard } from './_shared/TableCard';

// One build of one component by an agent, measured from the Claude Code transcript (scripts/eval-timeline.mjs
// --record). Times are clean agent time: every wait for the person is cut
// (between prompts, permission prompts, questions).
type Build = {
  key: string; name: string; phase: 'code' | 'figma'; created: boolean; started: string;
  ttfwSec: number | null; activeSec: number; readsBeforeWrite: number | null; writes: number; checks: number | null; errors: number | null; figmaCalls: number;
  // seconds of each process after the first write (buildSteps in scripts/eval-timeline.mjs); together they are activeSec - ttfwSec
  steps?: Partial<Record<'contract' | 'component' | 'stories' | 'docs' | 'checks' | 'other' | 'design' | 'review', number>>;
  batch?: number; // created in one turn with others (this many): activeSec is only the time its own files took to write
};
const speed = rawSpeed as unknown as { updated: string; builds: Build[] };
const builds = speed.builds;
const code = builds.filter(b => b.phase === 'code' && b.ttfwSec !== null) as Array<Build & { ttfwSec: number }>;

const minutes = (sec: number) => Math.round(sec / 6) / 10;
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const when = (iso: string) => `${day(iso)} ${iso.slice(11, 16)}`;


const names = [...new Set(builds.map(b => b.name))];

const small = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;


// The three parts of making a component, one card each under the overall time (owner 2026-12-17). Documentation is taken
// out of code and Figma, so nothing counts twice; work in a code session that isn't the component's is left out.
// A part with two picks adds their typical times: the docs page is written in the code session, the doc card in Figma's.
type Step = { label: string; detail: string; picks: Array<(b: Build) => number | null> };
const docsOf = (b: Build) => b.steps?.docs ?? 0;
const STEPS: Step[] = [
  { label: 'Code', detail: 'Reading, contract, component, stories and checks', picks: [b => b.phase === 'code' && b.ttfwSec !== null ? b.activeSec - docsOf(b) - (b.steps?.other ?? 0) : null] },
  { label: 'Figma', detail: 'Planning, design and review', picks: [b => b.phase === 'figma' ? b.activeSec - docsOf(b) : null] },
  { label: 'Documentation', detail: 'The docs page in Storybook and the doc card in Figma', picks: [b => b.phase === 'code' ? docsOf(b) || null : null, b => b.phase === 'figma' ? docsOf(b) || null : null] },
];
const byStart = [...builds].sort((a, b) => a.started.localeCompare(b.started));
// The step's typical time now (median of every session) and before its latest session.
function pickTrend(pick: Step['picks'][number]) {
  const rows = byStart.flatMap(b => { const v = pick(b); return v === null ? [] : [{ v, at: b.started }]; });
  const prev = rows.slice(0, -1);
  return { now: median(rows.map(r => r.v)), then: prev.length ? median(prev.map(r => r.v)) : null, date: prev.at(-1)?.at ?? null };
}
const add = (xs: Array<number | null>) => xs.some(x => x === null) ? null : xs.reduce<number>((a, x) => a + x!, 0);
type Trend = ReturnType<typeof pickTrend>;
const addTrends = (ts: Trend[]): Trend => ({
  now: add(ts.map(t => t.now)),
  then: add(ts.map(t => t.then ?? t.now)),
  date: ts.map(t => t.date).filter((d): d is string => !!d).sort().at(-1) ?? null,
});
const steps = STEPS.map(s => ({ ...s, ...addTrends(s.picks.map(pickTrend)) }));
const estimate = addTrends(steps);

// Green when the time went down since the last time, red when it went up (owner 2026-12-17, as on Health).
function Change({ now, then, date }: { now: number | null; then: number | null; date: string | null }) {
  if (now === null || then === null || !date) return <span style={small}>No earlier time to compare</span>;
  if (now === then) return <span style={small}>Same as on {day(date)}</span>;
  const faster = now < then;
  // The badge holds one word and the time goes beside it, wrapping below when the card is narrow, so it never leaves the card.
  return (
    <span style={{ ...small, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--helix-spacing-2xs)' }}>
      <Badge size="xs" variant={faster ? 'success' : 'danger'} label={faster ? 'Faster' : 'Slower'} />
      <span>than {minSec(then)} on {day(date)}</span>
    </span>
  );
}


// Every process of a build on its own (owner 2026-12-17: "separate times, to know where to improve"), in the same three
// parts as the cards. Share = this process's time out of all the time recorded in code, or in Figma.
type Process = { docs?: true; name: string; detail: string; pick: (b: Build) => number | null | undefined };
const PROCESSES: Array<{ where: 'Code' | 'Figma'; phase: Build['phase']; rows: Process[] }> = [
  { where: 'Code', phase: 'code', rows: [
    { name: 'Reading files', detail: 'Before the first write (AI Speed)', pick: b => b.ttfwSec },
    { name: 'Contract and tokens', detail: 'The contract, its types, tokens and eval prompt', pick: b => b.steps?.contract },
    { name: 'Component code', detail: 'The component and its CSS', pick: b => b.steps?.component },
    { name: 'Stories', detail: 'The stories and their keyboard tests', pick: b => b.steps?.stories },
    { docs: true, name: 'Docs page', detail: 'The text of the docs page in Storybook (.doc.ts)', pick: b => b.steps?.docs },
    { name: 'Checks and fixes', detail: 'Types, lint, accessibility and stability checks, and correcting what they find', pick: b => b.steps?.checks },
  ] },
  { where: 'Figma', phase: 'figma', rows: [
    { name: 'Planning', detail: 'Before the first change on the canvas', pick: b => b.ttfwSec },
    { name: 'Design', detail: 'Building or updating the component set', pick: b => b.steps?.design },
    { docs: true, name: 'Figma doc card', detail: 'The doc card and the variants table in Figma', pick: b => b.steps?.docs },
    { name: 'Review', detail: 'The audit, looking at the result and checks', pick: b => b.steps?.review },
  ] },
];
const PARTS = ['Code', 'Figma', 'Documentation'];
const processes = PROCESSES.flatMap(({ where, phase, rows }) => {
  const mine = builds.filter(b => b.phase === phase && b.steps);
  const timed = rows.map(p => ({ ...p, times: mine.map(p.pick).filter((v): v is number => !!v) }));
  const all = timed.reduce((a, p) => a + p.times.reduce((x, y) => x + y, 0), 0);
  return timed.map(p => {
    const total = p.times.reduce((x, y) => x + y, 0);
    return { where: p.docs ? 'Documentation' : where, name: p.name, detail: p.detail, share: all ? Math.round(total / all * 100) : 0, typical: median(p.times), longest: p.times.length ? Math.max(...p.times) : null, sessions: p.times.length };
  });
}).sort((a, b) => PARTS.indexOf(a.where) - PARTS.indexOf(b.where));
function ProcessTable() {
  return (
    <TableCard title="Time per process" scroll>
      <Table>
        <TableHead>
          <tr data-helix-part="table-row">
            <TableHeaderCell>Part</TableHeaderCell>
            <TableHeaderCell>Process</TableHeaderCell>
            <TableHeaderCell>Share</TableHeaderCell>
            <TableHeaderCell>Typical</TableHeaderCell>
            <TableHeaderCell>Longest</TableHeaderCell>
            <TableHeaderCell>Sessions</TableHeaderCell>
            <TableHeaderCell>What it includes</TableHeaderCell>
          </tr>
        </TableHead>
        <tbody data-helix-part="table-body">
          {processes.map(p => (
            <tr key={`${p.where} ${p.name}`} data-helix-part="table-row">
              <TableCell><Badge size="s" variant={p.where === 'Figma' ? 'info' : p.where === 'Documentation' ? 'success' : 'neutral'} label={p.where} /></TableCell>
              <TableCell><strong>{p.name}</strong></TableCell>
              <TableCell>{p.share}%</TableCell>
              <TableCell><span style={{ whiteSpace: 'nowrap' }}>{minSec(p.typical)}</span></TableCell>
              <TableCell><span style={{ whiteSpace: 'nowrap' }}>{minSec(p.longest)}</span></TableCell>
              <TableCell>{p.sessions}</TableCell>
              <TableCell>{p.detail}</TableCell>
            </tr>
          ))}
        </tbody>
      </Table>
    </TableCard>
  );
}

// Per component, every session added up by step: reading before the first write, then the rest (writing).
const sum = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) : null);
const readOf = (b: Build) => b.ttfwSec ?? 0;
const writeOf = (b: Build) => Math.max(0, b.activeSec - (b.ttfwSec ?? 0));
// A component's versions (owner 2026-12-17): its sessions grouped by day, so code and Figma built the same day are one
// version. Each version adds its sessions up by step; the table shows the latest and folds the older ones under it.
type Version = { date: string; codeRead: number | null; codeWrite: number | null; figmaRead: number | null; figmaWrite: number | null; docs: number | null; total: number | null };
const versionOf = (date: string, mine: Build[]): Version => {
  const c = mine.filter(b => b.phase === 'code'); const f = mine.filter(b => b.phase === 'figma');
  return {
    date,
    codeRead: sum(c.map(readOf)), codeWrite: sum(c.map(b => writeOf(b) - docsOf(b))), figmaRead: sum(f.map(readOf)), figmaWrite: sum(f.map(b => writeOf(b) - docsOf(b))),
    docs: sum(mine.map(docsOf).filter(v => v > 0)),
    total: sum(mine.map(b => b.activeSec)),
  };
};
const perComponent = [...names].sort((a, b) => a.localeCompare(b)).map(name => {
  const mine = builds.filter(b => b.name === name);
  const days = [...new Set(mine.map(b => b.started.slice(0, 10)))].sort().reverse();
  const versions = days.map(d => versionOf(mine.find(b => b.started.startsWith(d))!.started, mine.filter(b => b.started.startsWith(d))));
  return { name, latest: versions[0]!, older: versions.slice(1) };
});

// Every component at once, its latest version, step by step (owner 2026-12-17). Thin columns, names at 45°
// (Chart turns them when they don't fit); under 32px per component it scrolls sideways inside its card.
function EveryComponentChart() {
  const rows = perComponent.map(c => ({ name: c.name, v: c.latest }));
  const m = (x: number | null) => minutes(x ?? 0);
  return (
    <Card header="Every component, latest version">
      <div style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: `${rows.length * 32}px` }}>
          <Chart
            variant="stacked-bar"
            label="Minutes per component, latest version, by step"
            description="One bar per component, A to Z: the minutes of its latest version (the sessions of its last day), step by step. Older versions are in the table below."
            categories={rows.map(r => r.name)}
            series={[
              { name: 'Reading files (min)', data: rows.map(r => m(r.v.codeRead)) },
              { name: 'Writing code (min)', data: rows.map(r => m(r.v.codeWrite)) },
              { name: 'Figma planning (min)', data: rows.map(r => m(r.v.figmaRead)) },
              { name: 'Figma design (min)', data: rows.map(r => m(r.v.figmaWrite)) },
              { name: 'Documentation (min)', data: rows.map(r => m(r.v.docs)) },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}

// One row per component with its latest version; the chevron opens its older versions under it (owner 2026-12-17).
function VersionCells({ v }: { v: Version }) {
  return (
    <>
      <TableCell>{day(v.date)}</TableCell>
      <TableCell>{minSec(v.codeRead)}</TableCell>
      <TableCell>{minSec(v.codeWrite)}</TableCell>
      <TableCell>{minSec(v.figmaRead)}</TableCell>
      <TableCell>{minSec(v.figmaWrite)}</TableCell>
      <TableCell>{minSec(v.docs)}</TableCell>
      <TableCell><strong>{minSec(v.total)}</strong></TableCell>
    </>
  );
}
function ComponentRows({ c }: { c: (typeof perComponent)[number] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr data-helix-part="table-row">
        <TableCell>
          <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-2xs)' }}>
            {c.older.length
              ? <IconButton icon={open ? IconChevronDown : IconChevronRight} size="s" label={`${open ? 'Hide' : 'Show'} ${c.older.length} older version${c.older.length > 1 ? 's' : ''} of ${c.name}`} aria-expanded={open} onClick={() => setOpen(o => !o)} />
              : <span aria-hidden style={{ width: 'var(--helix-button-height-s)', flexShrink: 0 }} />}
            <strong>{c.name}</strong>
            {c.older.length ? <Badge size="xs" variant="neutral" label={`${c.older.length + 1} versions`} /> : null}
          </span>
        </TableCell>
        <VersionCells v={c.latest} />
      </tr>
      {open && c.older.map(v => (
        <tr key={v.date} data-helix-part="table-row" style={{ background: 'var(--helix-color-fill-surface)' }}>
          <TableCell>
            {/* Same row as the name above: spacer as wide as the chevron, same gap, so "Older version" starts where the name starts. */}
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-2xs)' }}>
              <span aria-hidden style={{ width: 'var(--helix-button-height-s)', flexShrink: 0 }} />
              <span style={small}>Older version</span>
            </span>
          </TableCell>
          <VersionCells v={v} />
        </tr>
      ))}
    </>
  );
}

// Every month from the first code build to the latest, empty months included (owner 2026-12-17: "all the months below").
const MONTHS = (() => {
  if (!code.length) return [];
  const sorted = [...code].sort((a, b) => a.started.localeCompare(b.started));
  const start = new Date(`${sorted[0]!.started.slice(0, 7)}-01T00:00:00Z`); const end = new Date(`${sorted.at(-1)!.started.slice(0, 7)}-01T00:00:00Z`);
  const out: Array<{ label: string; month: number | null; sofar: number | null }> = [];
  let carry: number | null = null;
  for (const d = start; d <= end; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const key = d.toISOString().slice(0, 7);
    const inMonth = sorted.filter(b => b.started.startsWith(key)).map(b => b.ttfwSec);
    const month: number | null = median(inMonth) ?? carry; carry = month;
    out.push({ label: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }), month, sofar: median(sorted.filter(b => b.started.slice(0, 7) <= key).map(b => b.ttfwSec)) });
  }
  return out;
})();

function AgentSpeedPage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="AI Speed"
        description="How fast an AI agent builds a Helix component, measured from its own session. AI Speed is the time to first write: how long the agent reads before it can start writing. A clearer system (contracts, skills, tokens) should bring it down. Every time here is clean time: waits for the person (between prompts, permission prompts, questions) never count. Idea from Nathan Curtis's per-session timing of spec-first component authoring. Refresh with pnpm eval:speed."
      />

      {/* The overall time first and big (like Health Score), then code, Figma and documentation; the details are below (owner 2026-12-17).
          Each card's badge compares it with the time before the latest session of that step: green when it went
          down, red when it went up. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <div style={{ gridColumn: 'span 2', display: 'grid' }}>
          <Card header="Estimated time per component">
            <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)', justifyItems: 'start' }}>
              <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-display-6xl-bold-fontSize)', lineHeight: 'var(--helix-textStyle-display-6xl-bold-lineHeight)' }}>{minSec(estimate.now)}</strong>
              <span style={small}>A new component from contract to Figma: code, Figma and documentation added up, each at its typical time</span>
              <Change now={estimate.now} then={estimate.then} date={estimate.date} />
            </div>
          </Card>
        </div>
        {steps.map(step => (
          <StatCard key={step.label} label={step.label}>
            <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{minSec(step.now)}</strong>
            <span style={small}>{step.detail}</span>
            <Change now={step.now} then={step.then} date={step.date} />
          </StatCard>
        ))}
      </div>

      <ProcessTable />

      {/* Build after build: every code build, oldest first, with the running median, so the trend reads at a glance. */}
      <Card header="AI Speed, month by month">
        <Chart
          variant="line"
          label="AI Speed per month (minutes)"
          description="Every month from the first build to today: the median minutes the agent read before its first line of code that month, and the median of every build so far. A month with no build keeps the month before's value."
          categories={MONTHS.map(m => m.label)}
          series={[
            { name: 'This month (min)', data: MONTHS.map(m => minutes(m.month!)) },
            { name: 'Median so far (min)', data: MONTHS.map(m => minutes(m.sofar!)) },
          ]}
        />
      </Card>

      <EveryComponentChart />

      {/* Overview: one row per component, its latest version; older versions fold under it (owner 2026-12-17). */}
      <TableCard title="Every component" scroll>
        <Table>
          <TableHead>
            <tr data-helix-part="table-row">
              <TableHeaderCell>Component</TableHeaderCell>
              <TableHeaderCell>Latest version</TableHeaderCell>
              <TableHeaderCell>Reading files</TableHeaderCell>
              <TableHeaderCell>Writing code</TableHeaderCell>
              <TableHeaderCell>Figma planning</TableHeaderCell>
              <TableHeaderCell>Figma design</TableHeaderCell>
              <TableHeaderCell>Documentation</TableHeaderCell>
              <TableHeaderCell>Total</TableHeaderCell>
            </tr>
          </TableHead>
          <tbody data-helix-part="table-body">
            {perComponent.map(c => <ComponentRows key={c.name} c={c} />)}
          </tbody>
        </Table>
      </TableCard>


      <span style={small}>
        Share: how much of the time recorded in code, or in Figma, each process takes.{' '}
        ≈ the component was created together with others, so this is only the time its own files took to write, without reading or checks: don’t compare it with the rest.{' '}
        {builds.length} sessions recorded · last updated {when(speed.updated)}. Transcripts stay on the machine where the agent ran,
        so run <code>pnpm eval:speed</code> there after building a component; earlier builds stay in <code>quality/agent-speed.json</code>.
        One build in detail: <code>pnpm eval:timeline --match helix --explain &lt;Name&gt;</code>.
      </span>
    </div>
  );
}

const meta: Meta = { title: 'Metrics/AI/Speed', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

// The report `pnpm eval:timeline` opens in the browser, as it is: one block per build in the style of Nathan Curtis's
// session timing — reads as colored, shaped markers, writes as W/F tags, checks as green ✓ / red ✗ pills. Written by `pnpm eval:speed`,
// without the text of the person's prompts (their dashed line stays).
// The report's own controls are hidden: Helix ones drive it (owner 2026-12-16: "use the components of my design system").
// It opens at the closest zoom (400 px/min), in Storybook's font, one component block after another with a line between.
const ZOOMS = ['50', '100', '200', '400'];
const ROWS = ['15', '30', '45', '60', '90', '120'];
function TimelineView() {
  const [height, setHeight] = useState(900);
  const [zoom, setZoom] = useState('400');
  const [rowMin, setRowMin] = useState('45');
  const [component, setComponent] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const components = [...new Set(builds.map(b => b.name))].sort();

  // Push the Helix controls' values into the report and redraw it.
  const apply = () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.getElementById('px')) return;
    const set = (id: string, v: string) => { const el = doc.getElementById(id) as HTMLInputElement; el.value = v; el.dispatchEvent(new Event('input')); };
    set('px', zoom); set('mx', rowMin); set('q', component);
    setHeight(doc.documentElement.scrollHeight + 16);
  };
  useEffect(apply, [zoom, rowMin, component]);

  const onLoad = () => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    const style = doc.createElement('style');
    // Storybook's own font (read from this page, so it follows the theme), no second set of controls, and no page
    // padding of its own, so the report lines up with the title and the controls above it (owner 2026-12-16).
    style.textContent = `:root{--timeline-font:${getComputedStyle(document.body).fontFamily}}.controls{display:none}body{padding:0 !important}`;
    doc.head.appendChild(style);
    apply();
  };

  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
      <StoryHeader
        title="AI Speed Timeline"
        description="Where each build's time went, call by call, in the style of Nathan Curtis's spec-first authoring timings: what the agent read before its first write (AI Speed), every write, check and Figma call. One block per build: a component built in code and then in Figma shows once per build. Each kind of read has its own color and shape, a passed check is a green pill and a failed one red. Hover a marker for the file or command. Refresh with pnpm eval:speed."
      />
      {/* The three controls on one line (owner 2026-12-16) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', alignItems: 'end', gap: 'var(--helix-spacing-m)' }}>
        <Select label="Zoom" value={zoom} onChange={setZoom} options={ZOOMS.map(z => ({ value: z, label: `${z} px per minute` }))} />
        <Select label="Minutes per row" value={rowMin} onChange={setRowMin} options={ROWS.map(m => ({ value: m, label: `${m} min` }))} />
        <Select label="Component" value={component} onChange={setComponent} options={[{ value: '', label: 'All components' }, ...components.map(n => ({ value: n, label: n }))]} />
      </div>
      <iframe
        ref={frame}
        title="Agent session timeline"
        srcDoc={timelineHtml}
        onLoad={onLoad}
        style={{ width: '100%', height, border: 0, borderRadius: 'var(--helix-radius-l)' }}
      />
    </div>
  );
}

export const Dashboard: Story = { render: () => <AgentSpeedPage /> };
export const Timeline: Story = { render: () => <TimelineView /> };
