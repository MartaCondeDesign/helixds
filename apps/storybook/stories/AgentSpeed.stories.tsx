import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Badge, Card, Chart, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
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
  batch?: number; // created in one turn with others (this many): activeSec is only the time its own files took to write
};
const speed = rawSpeed as unknown as { updated: string; builds: Build[] };
const builds = speed.builds;
const code = builds.filter(b => b.phase === 'code' && b.ttfwSec !== null) as Array<Build & { ttfwSec: number }>;
const figma = builds.filter(b => b.phase === 'figma');
const figmaRead = figma.flatMap(b => b.ttfwSec === null ? [] : [b.ttfwSec]);

const minutes = (sec: number) => Math.round(sec / 6) / 10;
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const when = (iso: string) => `${day(iso)} ${iso.slice(11, 16)}`;

const first = code[0]; const last = code.at(-1);
const trend = first && last && first !== last ? last.ttfwSec - first.ttfwSec : null;

// Total agent time per component, code and Figma side by side.
const names = [...new Set(builds.map(b => b.name))];
const total = (name: string, phase: Build['phase']) => builds.filter(b => b.name === name && b.phase === phase).reduce((a, b) => a + b.activeSec, 0);

const small = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <StatCard label={label}>
      <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{value}</strong>
      <span style={small}>{detail}</span>
    </StatCard>
  );
}

function AgentSpeedPage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="AI Speed"
        description="How fast an AI agent builds a Helix component, measured from its own session. AI Speed is the time to first write: how long the agent reads before it can start writing. A clearer system (contracts, skills, tokens) should bring it down. Every time here is clean time: waits for the person (between prompts, permission prompts, questions) never count. Idea from Nathan Curtis's per-session timing of spec-first component authoring. Refresh with pnpm eval:speed."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        {/* One card per step of a build, so it reads at a glance where the time goes (owner 2026-12-16).
            Reading = the time before the first write (AI Speed); the rest of the session is the writing. */}
        <Metric label="Reading files" value={minSec(median(code.map(b => b.ttfwSec)))} detail={`AI Speed: files the agent reads before its first line of code · over ${code.length} builds${trend === null ? '' : `, ${trend <= 0 ? 'faster' : 'slower'} by ${minSec(Math.abs(trend))} than the first`}`} />
        <Metric label="Writing code" value={minSec(median(code.map(b => Math.max(0, b.activeSec - b.ttfwSec))))} detail="From the first file written to the last, checks and fixes included" />
        <Metric label="Figma planning" value={minSec(median(figmaRead))} detail="Reading the contract and the file before the first change on the canvas" />
        <Metric label="Figma design" value={minSec(median(figma.flatMap(b => b.ttfwSec === null ? [] : [Math.max(0, b.activeSec - b.ttfwSec)])))} detail={`Building or updating the component set · over ${figma.length} sessions`} />
        <Metric label="Figma review" value="—" detail="Not measured yet: the audit runs inside the Figma session, so its time is part of Figma design" />
      </div>

      <Card header="AI Speed, build after build">
        <Chart
          variant="line"
          label="AI Speed per build (minutes)"
          description="Each point is one code build of a component, oldest first. Lower is better: the agent found what it needed sooner."
          categories={code.map(b => `${b.name} · ${when(b.started)}`)}
          series={[{ name: 'AI Speed (min)', data: code.map(b => minutes(b.ttfwSec)) }]}
        />
      </Card>

      <Card header="Time per component, code and Figma">
        <Chart
          variant="stacked-bar"
          label="Agent minutes per component, code and Figma"
          description="Every recorded session of each component added up. Figma counts building the component set and later updates (tables, fixes). Components created together with others (≈ in the table) count only the time their own files took to write."
          categories={names}
          series={[{ name: 'Code', data: names.map(n => minutes(total(n, 'code'))) }, { name: 'Figma', data: names.map(n => minutes(total(n, 'figma'))) }]}
        />
      </Card>

      <TableCard title="Every recorded session">
        <Table>
          <TableHead>
            <tr data-helix-part="table-row">
              <TableHeaderCell>Component</TableHeaderCell>
              <TableHeaderCell>Where</TableHeaderCell>
              <TableHeaderCell>When</TableHeaderCell>
              <TableHeaderCell>AI Speed</TableHeaderCell>
              <TableHeaderCell>Agent time</TableHeaderCell>
              <TableHeaderCell>Reads before writing</TableHeaderCell>
              <TableHeaderCell>Writes</TableHeaderCell>
              <TableHeaderCell>Checks</TableHeaderCell>
              <TableHeaderCell>Errors</TableHeaderCell>
              <TableHeaderCell>Figma calls</TableHeaderCell>
            </tr>
          </TableHead>
          <tbody data-helix-part="table-body">
            {[...builds].reverse().map(b => (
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
function TimelineView() {
  const [height, setHeight] = useState(900);
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
      <StoryHeader
        title="AI Speed Timeline"
        description="Where each build's time went, call by call, in the style of Nathan Curtis's spec-first authoring timings: what the agent read before its first write (AI Speed), every write, check and Figma call. Each kind of read has its own color and shape, a passed check is a green pill and a failed one red. Hover a marker for the file or command. Refresh with pnpm eval:speed."
      />
      <iframe
        title="Agent session timeline"
        srcDoc={timelineHtml}
        onLoad={e => { const doc = e.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight + 16); }}
        style={{ width: '100%', height, border: 0, borderRadius: 'var(--helix-radius-l)' }}
      />
    </div>
  );
}

export const Dashboard: Story = { render: () => <AgentSpeedPage /> };
export const Timeline: Story = { render: () => <TimelineView /> };
