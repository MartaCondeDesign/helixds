import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { Accordion, Badge, Card, Chart, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '@helixds/react';
import report from '../../../quality/ai-readiness.json';
import history from '../../../quality/ai-readiness-history.json';
import { StoryHeader } from './_shared/StoryHeader';
import { TableCard } from './_shared/TableCard';
import { shortDate } from './_shared/metrics-data';

// Data from `pnpm readiness` (scripts/ai-readiness.ts). Every number on this page carries how it's computed,
// its evidence and the command that recomputes it — so it can be checked, not just believed.

type Check = { id: string; label: string; score: number | null; how: string; evidence: string[]; command: string; n?: number };
type Point = { date: string; commit: string; score: number | null; readable: number; used: number | null };

const muted = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' };
const mono = { fontFamily: 'var(--font-mono)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' };

const tone = (score: number | null) => (score === null ? 'neutral' : score >= 70 ? 'success' : score >= 40 ? 'warning' : 'danger');

function Score({ value, label }: { value: number | null; label: string }) {
  return <Badge variant={tone(value)} label={value === null ? `${label}: no data` : `${label}: ${value}`} />;
}

// One row's "where does this number come from?": how, evidence, command.
function Evidence({ check }: { check: Check }) {
  return (
    <Accordion label={`Where does ${check.score ?? 'n/a'} come from?`}>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
        <span style={muted}>{check.how}</span>
        <pre style={{ ...mono, margin: 0, whiteSpace: 'pre-wrap' }}>{check.evidence.join('\n')}</pre>
        <span style={muted}>Recompute: <code style={mono}>{check.command}</code></span>
      </div>
    </Accordion>
  );
}

function ChecksTable({ title, description, checks }: { title: string; description?: ReactNode; checks: Check[] }) {
  return (
    <TableCard title={title} description={description} columns={['20%', '14%', 'auto']}>
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Check</TableHeaderCell>
          <TableHeaderCell>Score</TableHeaderCell>
          <TableHeaderCell>Evidence</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {checks.map(check => (
          <TableRow key={check.id}>
            <TableCell>{check.label}{check.n !== undefined ? <span style={muted}> · {check.n} answers</span> : null}</TableCell>
            <TableCell><Score value={check.score} label="Score" /></TableCell>
            <TableCell><Evidence check={check} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </TableCard>
  );
}

function AIReadinessPage() {
  const points = history as Point[];
  // One point per day (its last run), labelled like every other Metrics chart: "9 Oct", not "2026-10-09 cf9bb48".
  const byDay = [...new Map(points.map(p => [p.date.slice(0, 10), { ...p, date: p.date.slice(0, 10) }])).values()];
  const used = report.used;
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
      <StoryHeader
        title="AI Readability"
        description="Is Helix ready to be read (and used) by a coding agent? Readable is computed from the repo, deterministic and free. Used well comes from what agents actually wrote in the evals. Every number opens to show how it's computed, its evidence and the command that recomputes it. Refresh with pnpm readiness."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <Card header="Overall">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>
              {report.score === null ? 'Not rated yet' : `${report.score} / 100 · ${report.tier}`}
            </strong>
            <span style={muted}>
              {report.score === null
                ? 'Readable alone only says the pieces exist: not that agents use them well. A score needs Used well to cover enough tasks.'
                : 'The Used well score: what agents actually do with Helix. Readable is shown as prerequisites, not averaged in: it would lift the score whatever agents do. Tiers: 70+ AI-native, 40+ Invested, below that Emerging.'}
            </span>
            <span style={muted}>Last measured {new Date(report.generatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · Helix version {report.commit}</span>
          </div>
        </Card>
        <Card header="Readable (prerequisites)">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <Score value={report.readable.score} label="Readable" />
            <span style={muted}>Presence and coverage checks: the pieces an agent needs are there. They don't show the pieces work: Used well does.</span>
          </div>
        </Card>
        <Card header="Used well">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <Score value={used.score} label="Used well" />
            <span style={muted}>{used.coverageNote}. {used.olderAnswersExcluded} older answers aren't counted: they were made before {used.epoch.date}, when the package was renamed to @helixds/react, so they use names that no longer exist.</span>
          </div>
        </Card>
      </div>

      <ChecksTable title="Can an agent read Helix?" checks={report.readable.checks as Check[]} />

      {/* The "not enough data" note belongs to this table: it says why its scores are empty (owner 2026-12-16). */}
      <ChecksTable
        title="Do agents use it well?"
        description={used.enough ? undefined : <>
          Not enough data to rate yet: {used.coverageNote}. Tasks answered: {used.tasksCovered.join(', ') || 'none'}.
          Run the screen tasks, e.g. <code style={mono}>pnpm eval:ladder --prompt screen-delete-account,screen-signup-errors,screen-notification-settings,screen-save-feedback,screen-team-members --levels no-context,mcp --runs 1 --yes</code>, then <code style={mono}>pnpm eval:judge</code> and <code style={mono}>pnpm readiness</code>.
        </>}
        checks={used.checks as Check[]}
      />

      {byDay.length > 1 ? (
        <Card header="AI Readability by day">
          <Chart
            variant="line"
            label="AI Readability by day"
            description="Each day's last run of pnpm readiness. Gaps mean that part wasn't rated."
            categories={byDay.map(p => shortDate(p.date))}
            series={[
              { name: 'Readable', data: byDay.map(p => p.readable) },
              { name: 'Used well', data: byDay.map(p => p.used) },
              { name: 'Overall', data: byDay.map(p => p.score) },
            ]}
          />
        </Card>
      ) : null}
    </div>
  );
}

// Hidden from the sidebar for now ('!dev'); drop the tag to show it again.
const meta: Meta = { title: 'Metrics/AI/Readability', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Readiness: Story = { render: () => <AIReadinessPage /> };
