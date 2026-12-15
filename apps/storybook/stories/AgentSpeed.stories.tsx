import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Badge, Card, Chart, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import timelineHtml from '../../../quality/agent-timeline.html?raw';
import rawSpeed from '../../../quality/agent-speed.json';
import { StoryHeader } from './_shared/StoryHeader';

// One build of one component by an agent, measured from the Claude Code transcript (scripts/eval-timeline.mjs
// --record). Times are clean agent time: every wait for the person is cut (between prompts,
// permission prompts, questions) — only the time spent building or reviewing counts.
type Build = {
  key: string; name: string; phase: 'code' | 'figma'; created: boolean; started: string;
  ttfwSec: number | null; activeSec: number; readsBeforeWrite: number; writes: number; checks: number; errors: number; figmaCalls: number;
};
const speed = rawSpeed as unknown as { updated: string; builds: Build[] };
const builds = speed.builds;
const code = builds.filter(b => b.phase === 'code' && b.ttfwSec !== null) as Array<Build & { ttfwSec: number }>;
const figma = builds.filter(b => b.phase === 'figma');

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const minutes = (sec: number) => Math.round(sec / 6) / 10;
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const orDash = (sec: number | null) => sec === null ? '—' : mmss(sec);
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
    <Card>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)' }}>
        <span style={{ color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>{label}</span>
        <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{value}</strong>
        <span style={small}>{detail}</span>
      </div>
    </Card>
  );
}

function AgentSpeedPage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Speed"
        description="How long an AI agent takes to build a Helix component, measured from its own session. TTFW — time to first write — is the key number: how long the agent reads before it can start writing. A clearer system (contracts, skills, tokens) should bring it down. Every time here is clean time: waits for the person (between prompts, permission prompts, questions) never count. Idea from Nathan Curtis's per-session timing of spec-first component authoring. Refresh with pnpm eval:speed."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <Metric label="TTFW — last build" value={last ? mmss(last.ttfwSec) : '—'} detail={last ? `${last.name}, ${when(last.started)} · ${last.readsBeforeWrite} reads before the first write` : 'No build recorded yet'} />
        <Metric label="TTFW — median" value={orDash(median(code.map(b => b.ttfwSec)))} detail={`Over ${code.length} code builds${trend === null ? '' : ` · ${trend <= 0 ? '↓' : '↑'} ${mmss(Math.abs(trend))} since the first one`}`} />
        <Metric label="Build time — median" value={orDash(median(code.map(b => b.activeSec)))} detail="Clean agent time, code side — waits for you never count" />
        <Metric label="Figma TTFW — median" value={orDash(median(figma.flatMap(b => b.ttfwSec === null ? [] : [b.ttfwSec])))} detail="In Figma the first write is the first call that changes the canvas" />
        <Metric label="Figma time — median" value={orDash(median(figma.map(b => b.activeSec)))} detail={`Clean time over ${figma.length} Figma sessions (building or reviewing a component set) — waits for you never count`} />
      </div>

      <Card header="Time to first write, build after build">
        <Chart
          variant="line"
          label="Time to first write per build (minutes)"
          description="Each point is one code build of a component, oldest first. Lower is better: the agent found what it needed sooner."
          categories={code.map(b => `${b.name} · ${when(b.started)}`)}
          series={[{ name: 'TTFW (min)', data: code.map(b => minutes(b.ttfwSec)) }]}
        />
      </Card>

      <Card header="Time per component — code and Figma">
        <Chart
          variant="stacked-bar"
          label="Agent minutes per component, code and Figma"
          description="Every recorded session of each component added up. Figma counts building the component set and later updates (tables, fixes)."
          categories={names}
          series={[{ name: 'Code', data: names.map(n => minutes(total(n, 'code'))) }, { name: 'Figma', data: names.map(n => minutes(total(n, 'figma'))) }]}
        />
      </Card>

      <Card header="Every recorded session" padding="none">
        <Table>
          <TableHead>
            <tr data-helix-part="table-row">
              <TableHeaderCell>Component</TableHeaderCell>
              <TableHeaderCell>Where</TableHeaderCell>
              <TableHeaderCell>When</TableHeaderCell>
              <TableHeaderCell>TTFW</TableHeaderCell>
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
                <TableCell>{orDash(b.ttfwSec)}</TableCell>
                <TableCell>{mmss(b.activeSec)}</TableCell>
                <TableCell>{b.readsBeforeWrite}</TableCell>
                <TableCell>{b.writes}</TableCell>
                <TableCell>{b.checks}</TableCell>
                <TableCell>{b.errors}</TableCell>
                <TableCell>{b.figmaCalls}</TableCell>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <span style={small}>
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
// session timing — reads as shaped markers, writes as W/F tags, checks as ✓/✗ pills. Written by `pnpm eval:speed`,
// without the text of the person's prompts (their dashed line stays).
function TimelineView() {
  const [height, setHeight] = useState(900);
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
      <StoryHeader
        title="Speed — timeline"
        description="Where each build's time went, call by call, in the style of Nathan Curtis's spec-first authoring timings: what the agent read before its first write (TTFW), every write, check and Figma call. Black and white: each kind of read has its own shape, a passed check is an outlined pill and a failed one solid. Hover a marker for the file or command. Refresh with pnpm eval:speed."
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
