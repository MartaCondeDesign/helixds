import type { Meta, StoryObj } from '@storybook/react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Card, Chart, Select, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import timelineHtml from '../../../quality/agent-timeline.html?raw';
import rawSpeed from '../../../quality/agent-speed.json';
import { StoryHeader } from './_shared/StoryHeader';
import { StatCard } from './_shared/StatCard';
import { minSec } from './_shared/metrics-data';
import { CardTitle, SortHeader, TableCard, useSort, type SortValue } from './_shared/TableCard';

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


// One step of a build: which sessions it counts and how long the step took in each (oldest first).
type Step = { label: string; detail: string; pick: (b: Build) => number | null };
const STEPS: Step[] = [
  { label: 'Reading files', detail: 'AI Speed: what the agent reads before its first line of code', pick: b => b.phase === 'code' ? b.ttfwSec : null },
  { label: 'Writing code', detail: 'From the first file written to the last, checks and fixes included', pick: b => b.phase === 'code' && b.ttfwSec !== null ? Math.max(0, b.activeSec - b.ttfwSec) : null },
  { label: 'Figma planning', detail: 'Reading the contract and the file before the first change on the canvas', pick: b => b.phase === 'figma' ? b.ttfwSec : null },
  { label: 'Figma design', detail: 'Building or updating the component set', pick: b => b.phase === 'figma' && b.ttfwSec !== null ? Math.max(0, b.activeSec - b.ttfwSec) : null },
];
const byStart = [...builds].sort((a, b) => a.started.localeCompare(b.started));
// The step's typical time now (median of every session) and before its latest session.
function stepTrend(pick: Step['pick']) {
  const rows = byStart.flatMap(b => { const v = pick(b); return v === null ? [] : [{ v, at: b.started }]; });
  const prev = rows.slice(0, -1);
  return { now: median(rows.map(r => r.v)), then: prev.length ? median(prev.map(r => r.v)) : null, date: prev.at(-1)?.at ?? null };
}
const trends = STEPS.map(s => stepTrend(s.pick));
const add = (xs: Array<number | null>) => xs.some(x => x === null) ? null : xs.reduce<number>((a, x) => a + x!, 0);
const estimate = {
  now: add(trends.map(t => t.now)),
  then: add(trends.map(t => t.then ?? t.now)),
  date: trends.map(t => t.date).filter((d): d is string => !!d).sort().at(-1) ?? null,
};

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


// Every process of a build on its own (owner 2026-12-17: "separate times, to know where to improve"). Share = this
// process's time out of all the time recorded in code, or in Figma.
type Process = { name: string; detail: string; pick: (b: Build) => number | null | undefined };
const PROCESSES: Array<{ where: 'Code' | 'Figma'; phase: Build['phase']; rows: Process[] }> = [
  { where: 'Code', phase: 'code', rows: [
    { name: 'Reading files', detail: 'Before the first write (AI Speed)', pick: b => b.ttfwSec },
    { name: 'Contract and tokens', detail: 'The contract, its types, tokens and eval prompt', pick: b => b.steps?.contract },
    { name: 'Component code', detail: 'The component and its CSS', pick: b => b.steps?.component },
    { name: 'Stories', detail: 'The stories and their keyboard tests', pick: b => b.steps?.stories },
    { name: 'Documentation', detail: 'The docs page text (.doc.ts)', pick: b => b.steps?.docs },
    { name: 'Checks and fixes', detail: 'Types, lint, accessibility and stability checks, and correcting what they find', pick: b => b.steps?.checks },
  ] },
  { where: 'Figma', phase: 'figma', rows: [
    { name: 'Planning', detail: 'Before the first change on the canvas', pick: b => b.ttfwSec },
    { name: 'Design', detail: 'Building or updating the component set', pick: b => b.steps?.design },
    { name: 'Documentation', detail: 'The doc card and the variants table', pick: b => b.steps?.docs },
    { name: 'Review', detail: 'The audit, looking at the result and checks', pick: b => b.steps?.review },
  ] },
];
const processes = PROCESSES.flatMap(({ where, phase, rows }) => {
  const mine = builds.filter(b => b.phase === phase && b.steps);
  const timed = rows.map(p => ({ ...p, times: mine.map(p.pick).filter((v): v is number => !!v) }));
  const all = timed.reduce((a, p) => a + p.times.reduce((x, y) => x + y, 0), 0);
  return timed.map(p => {
    const total = p.times.reduce((x, y) => x + y, 0);
    return { where, name: p.name, detail: p.detail, share: all ? Math.round(total / all * 100) : 0, typical: median(p.times), longest: p.times.length ? Math.max(...p.times) : null, sessions: p.times.length };
  });
});
function ProcessTable() {
  return (
    <TableCard title="Time per process" scroll>
      <Table>
        <TableHead>
          <tr data-helix-part="table-row">
            <TableHeaderCell>Where</TableHeaderCell>
            <TableHeaderCell>Process</TableHeaderCell>
            <TableHeaderCell>Share of the time</TableHeaderCell>
            <TableHeaderCell>Typical</TableHeaderCell>
            <TableHeaderCell>Longest</TableHeaderCell>
            <TableHeaderCell>Sessions</TableHeaderCell>
            <TableHeaderCell>What it includes</TableHeaderCell>
          </tr>
        </TableHead>
        <tbody data-helix-part="table-body">
          {processes.map(p => (
            <tr key={`${p.where} ${p.name}`} data-helix-part="table-row">
              <TableCell><Badge size="s" variant={p.where === 'Figma' ? 'info' : 'neutral'} label={p.where} /></TableCell>
              <TableCell><strong>{p.name}</strong></TableCell>
              <TableCell>{p.share}%</TableCell>
              <TableCell>{minSec(p.typical)}</TableCell>
              <TableCell>{minSec(p.longest)}</TableCell>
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
const perComponent = names.map(name => {
  const mine = builds.filter(b => b.name === name);
  const c = mine.filter(b => b.phase === 'code'); const f = mine.filter(b => b.phase === 'figma');
  return {
    name, first: mine.map(b => b.started).sort()[0]!,
    codeRead: sum(c.map(readOf)), codeWrite: sum(c.map(writeOf)), figmaRead: sum(f.map(readOf)), figmaWrite: sum(f.map(writeOf)),
    total: sum(mine.map(b => b.activeSec)),
  };
}).sort((a, b) => a.first.localeCompare(b.first));

// Pick one component and see each of its builds, step by step.
// Every recorded session: alphabetical by component first, each column sortable (owner 2026-12-16).
const SESSION_SORT: Record<string, (b: Build) => SortValue> = {
  name: b => b.name, where: b => b.phase, when: b => b.started, speed: b => b.ttfwSec, time: b => b.activeSec,
  reads: b => b.readsBeforeWrite, writes: b => b.writes, checks: b => b.checks, errors: b => b.errors, figma: b => b.figmaCalls,
};
function SessionsTable() {
  const { rows, sort, toggle } = useSort(builds, SESSION_SORT, { key: 'name', dir: 'asc' });
  return (
      <TableCard title="Every recorded session" scroll>
        <Table>
          <TableHead>
            <tr data-helix-part="table-row">
              <SortHeader label="Component" sortKey="name" sort={sort} onSort={toggle} />
              <SortHeader label="Where" sortKey="where" sort={sort} onSort={toggle} />
              <SortHeader label="When" sortKey="when" sort={sort} onSort={toggle} />
              <SortHeader label="AI Speed" sortKey="speed" sort={sort} onSort={toggle} />
              <SortHeader label="Agent time" sortKey="time" sort={sort} onSort={toggle} />
              <SortHeader label="Reads before writing" sortKey="reads" sort={sort} onSort={toggle} />
              <SortHeader label="Writes" sortKey="writes" sort={sort} onSort={toggle} />
              <SortHeader label="Checks" sortKey="checks" sort={sort} onSort={toggle} />
              <SortHeader label="Errors" sortKey="errors" sort={sort} onSort={toggle} />
              <SortHeader label="Figma calls" sortKey="figma" sort={sort} onSort={toggle} />
            </tr>
          </TableHead>
          <tbody data-helix-part="table-body">
            {rows.map(b => (
              <tr key={b.key} data-helix-part="table-row">
                <TableCell><strong>{b.name}</strong></TableCell>
                <TableCell><Badge size="s" variant={b.phase === 'figma' ? 'info' : 'neutral'} label={b.phase === 'figma' ? 'Figma' : b.created ? 'Code · new' : 'Code'} /></TableCell>
                <TableCell>{when(b.started)}</TableCell>
                <TableCell>{minSec(b.ttfwSec)}</TableCell>
                <TableCell>{b.batch ? `≈ ${minSec(b.activeSec)}` : minSec(b.activeSec)}</TableCell>
                <TableCell>{b.readsBeforeWrite ?? '—'}</TableCell>
                <TableCell>{b.writes}</TableCell>
                <TableCell>{b.checks ?? '—'}</TableCell>
                <TableCell>{b.errors ?? '—'}</TableCell>
                <TableCell>{b.figmaCalls}</TableCell>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableCard>
  );
}

function OneComponent() {
  // Opens on the latest component built, not the first one (Button's long first Figma session squashed the chart).
  const latest = [...builds].sort((a, b) => b.started.localeCompare(a.started))[0]?.name;
  const [name, setName] = useState(latest ?? names[0] ?? '');
  const mine = builds.filter(b => b.name === name);
  return (
    <Card header={<CardTitle title="One component, build by build" actions={
      <Select label="Component" hideLabel value={name} onChange={setName} options={[...names].sort().map(n => ({ value: n, label: n }))} />} />}>
      <Chart
        variant="stacked-bar"
        label={`${name}: minutes per build, by step`}
        description="Each bar is one session of this component, oldest first: the minutes of each process. Building is the component's code, or the component set in Figma. Other work done in the same session is left out."
        categories={mine.map(b => `${b.phase === 'figma' ? 'Figma' : 'Code'} · ${when(b.started)}`)}
        series={[
          { name: 'Reading (min)', data: mine.map(b => minutes(readOf(b))) },
          { name: 'Contract and tokens (min)', data: mine.map(b => minutes(b.steps?.contract ?? 0)) },
          { name: 'Building (min)', data: mine.map(b => minutes(b.steps ? (b.steps.component ?? b.steps.design ?? 0) : writeOf(b))) },
          { name: 'Stories (min)', data: mine.map(b => minutes(b.steps?.stories ?? 0)) },
          { name: 'Documentation (min)', data: mine.map(b => minutes(b.steps?.docs ?? 0)) },
          { name: 'Checks and review (min)', data: mine.map(b => minutes(b.steps?.checks ?? b.steps?.review ?? 0)) },
        ]}
      />
    </Card>
  );
}

function AgentSpeedPage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="AI Speed"
        description="How fast an AI agent builds a Helix component, measured from its own session. AI Speed is the time to first write: how long the agent reads before it can start writing. A clearer system (contracts, skills, tokens) should bring it down. Every time here is clean time: waits for the person (between prompts, permission prompts, questions) never count. Idea from Nathan Curtis's per-session timing of spec-first component authoring. Refresh with pnpm eval:speed."
      />

      {/* The estimate first and big (like Health Score), then one card per step of a build (owner 2026-12-17).
          Each card's badge compares it with the time before the latest session of that step: green when it went
          down, red when it went up. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <div style={{ gridColumn: 'span 2', gridRow: 'span 2', display: 'grid' }}>
          <Card header="Estimated time per component">
            <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)', justifyItems: 'start' }}>
              <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-display-6xl-bold-fontSize)', lineHeight: 'var(--helix-textStyle-display-6xl-bold-lineHeight)' }}>{minSec(estimate.now)}</strong>
              <span style={small}>A new component from contract to Figma: the typical time of each step below, added up</span>
              <Change now={estimate.now} then={estimate.then} date={estimate.date} />
            </div>
          </Card>
        </div>
        {STEPS.map(step => {
          const t = stepTrend(step.pick);
          return (
            <StatCard key={step.label} label={step.label}>
              <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{minSec(t.now)}</strong>
              <span style={small}>{step.detail}</span>
              <Change now={t.now} then={t.then} date={t.date} />
            </StatCard>
          );
        })}
      </div>

      <ProcessTable />

      {/* Build after build: every code build, oldest first, with the running median, so the trend reads at a glance. */}
      <Card header="AI Speed, build after build">
        <Chart
          variant="line"
          label="AI Speed per build (minutes)"
          description="Each point is one code build of a component, oldest first: the minutes the agent read before its first line of code. The second line is the median of every build so far."
          categories={code.map(b => `${b.name} · ${day(b.started)}`)}
          series={[
            { name: 'This build (min)', data: code.map(b => minutes(b.ttfwSec)) },
            { name: 'Median so far (min)', data: code.map((_, i) => minutes(median(code.slice(0, i + 1).map(b => b.ttfwSec))!)) },
          ]}
        />
      </Card>

      <OneComponent />

      {/* Overview: how long each component took to make, step by step (owner 2026-12-16). */}
      <TableCard title="Every component" scroll>
        <Table>
          <TableHead>
            <tr data-helix-part="table-row">
              <TableHeaderCell>Component</TableHeaderCell>
              <TableHeaderCell>Built</TableHeaderCell>
              <TableHeaderCell>Reading files</TableHeaderCell>
              <TableHeaderCell>Writing code</TableHeaderCell>
              <TableHeaderCell>Figma planning</TableHeaderCell>
              <TableHeaderCell>Figma design</TableHeaderCell>
              <TableHeaderCell>Total</TableHeaderCell>
            </tr>
          </TableHead>
          <tbody data-helix-part="table-body">
            {perComponent.map(c => (
              <tr key={c.name} data-helix-part="table-row">
                <TableCell><strong>{c.name}</strong></TableCell>
                <TableCell>{day(c.first)}</TableCell>
                <TableCell>{minSec(c.codeRead)}</TableCell>
                <TableCell>{minSec(c.codeWrite)}</TableCell>
                <TableCell>{minSec(c.figmaRead)}</TableCell>
                <TableCell>{minSec(c.figmaWrite)}</TableCell>
                <TableCell><strong>{minSec(c.total)}</strong></TableCell>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableCard>

      <SessionsTable />

      <span style={small}>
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
