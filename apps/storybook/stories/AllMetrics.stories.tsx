import type { Meta, StoryObj } from '@storybook/react';
import { Badge, Card, Chart, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import dashboard from '../../../quality/dashboard.json';
import history from '../../../quality/history.json';
import accessibility from '../../../quality/accessibility.json';
import readiness from '../../../quality/ai-readiness.json';
import tokenAudit from '../../../quality/token-audit.json';
import rawSpeed from '../../../quality/agent-speed.json';
import { StoryHeader } from './_shared/StoryHeader';

// Every number Helix measures about itself, where it shows and how to refresh it. Only automatic checks are scored
// (root CLAUDE.md rule 14); "Report" rows are shown but never averaged into a score.
type Row = { metric: string; measures: string; page: string; command: string; source: string; scored: boolean };
type Group = { title: string; rows: Row[] };

const GROUPS: Group[] = [
  { title: 'Design system health', rows: [
    { metric: 'Health score', measures: 'Average of the six signals below, each a 0–100% rate, equal weight.', page: 'Health', command: 'pnpm quality snapshot', source: 'quality/dashboard.json · history.json', scored: true },
    { metric: 'Component readiness', measures: 'Share of components that are stable: the 8 automatic criteria pass and they are aligned in Figma.', page: 'Health', command: 'pnpm verify:stable', source: 'contracts/stability.json', scored: true },
    { metric: 'Figma alignment', measures: 'Share of components in Figma and aligned with code (colors, sizes, typography, variables).', page: 'Health · Components/Status', command: 'pnpm verify:stable · pnpm figma:audit', source: 'contracts/figma-sync.json', scored: true },
    { metric: 'Agent reliability', measures: 'Share of current eval answers that pass their task checklist.', page: 'AI/Evals · Health', command: 'pnpm eval:report', source: 'quality/dashboard.json', scored: true },
    { metric: 'Rule compliance', measures: 'Share of eval answers free of each global mistake (doesn’t compile, invented props, raw colors…).', page: 'AI/Evals · Health', command: 'pnpm eval:report', source: 'quality/dashboard.json', scored: true },
    { metric: 'Governance coverage', measures: 'Share of contracts with rationale, neverUseFor and governance boundaries.', page: 'Health', command: 'pnpm verify:governance', source: 'quality/dashboard.json', scored: true },
    { metric: 'Accessibility', measures: 'Average per-component accessibility score: share of the automatic checks (keys, focus, axe, contrast, target size, reflow…) that pass.', page: 'Components/Accessibility', command: 'pnpm a11y', source: 'quality/accessibility.json', scored: true },
  ] },
  { title: 'Components', rows: [
    { metric: 'Status (draft · beta · stable)', measures: 'Per component: contract, types, tokens, stories + axe, keyboard tests, AA contrast light and dark, reduced motion, eval — plus Figma.', page: 'Components/Status', command: 'pnpm verify:stable', source: 'contracts/stability.json', scored: true },
    { metric: 'Code → Figma props match', measures: 'Props whose Figma property has the same name, type and order as in code (e.g. 240 of 252).', page: 'Each docs page (Code → Figma table)', command: 'pnpm docs:figma-map', source: '.ai/maps/figma-map.json', scored: false },
    { metric: 'Uses · Used by · Impact', measures: 'Which components each one renders, and which ones a change can reach.', page: 'Components/Usage', command: 'pnpm docs:manifest', source: 'contracts/manifest.json', scored: false },
    { metric: 'Token usage', measures: 'Token references vs hardcoded colors and sizes in each component’s CSS.', page: '—', command: 'pnpm audit:token-usage', source: 'quality/token-audit.json', scored: false },
    { metric: 'Token exceptions', measures: 'Component tokens that skip the semantic layer, and why.', page: '—', command: 'pnpm docs:token-exceptions', source: '.ai/maps/component-token-exceptions.md', scored: false },
  ] },
  { title: 'AI agents', rows: [
    { metric: 'Eval pass rate', measures: 'Share of agent answers to the eval prompts that pass every check of their task.', page: 'AI/Evals', command: 'pnpm eval:run · pnpm eval:report', source: 'quality/dashboard.json', scored: true },
    { metric: 'Context ladder · tokens per answer', measures: 'Pass rate and token cost of the same tasks with more or less Helix context (none → AGENTS.md → MCP).', page: 'AI/Evals', command: 'pnpm quality snapshot', source: 'evals/ladder.json · rounds.json', scored: false },
    { metric: 'Improvement rounds', measures: 'Each eval round compared with the one before it: better, worse or the same.', page: 'AI/Evals', command: 'pnpm quality snapshot', source: 'quality/dashboard.json', scored: false },
    { metric: 'AI readability', measures: 'How readable Helix is for an agent (entry points, contracts, typed props, tokens, docs, guardrails) and how well agents use it.', page: 'AI/Readability', command: 'pnpm readiness', source: 'quality/ai-readiness.json', scored: false },
    { metric: 'TTFW — time to first write', measures: 'Clean agent time (waits for the person never count) from the request to the first file written while building a component. Lower = the system tells the agent what it needs sooner (Nathan Curtis).', page: 'AI/Speed', command: 'pnpm eval:speed', source: 'quality/agent-speed.json', scored: false },
    { metric: 'Build time per component', measures: 'Clean agent time to build or review each component, code and Figma — no waits for the person — with reads, writes, checks and Figma calls.', page: 'AI/Speed', command: 'pnpm eval:speed · eval:timeline --explain <Name>', source: 'quality/agent-speed.json', scored: false },
    { metric: 'Hook catches', measures: 'What the guardrails stopped in real sessions: lint blocks, contracts not read, owner-gate asks, and whether the agent recovered.', page: '—', command: 'pnpm eval:traces', source: 'evals/traces/hooks/*.jsonl (local)', scored: false },
  ] },
  { title: 'Activity', rows: [
    { metric: 'Commits per day', measures: 'Calendar of every commit, grouped by day.', page: 'Health/Activity · Changelog', command: 'pnpm docs:changelog', source: '.ai/maps/changelog.json', scored: false },
    { metric: 'Components and tokens', measures: 'How many components (by status) and tokens Helix has.', page: 'Health', command: 'pnpm quality snapshot', source: 'quality/dashboard.json', scored: false },
  ] },
];

// ── Dashboard: the same metrics as cards, with their latest value ─────────────────────────────────────────────
type Snapshot = { generatedAt: string; healthScore: number | null; healthScoreBreakdown: Record<string, number | null>; components: { total: number; byStatus: Record<string, number> }; figma: Record<string, number>; tokens: { defined: number }; evals: { generations: number; passRate: number | null; promptsCovered: number } };
type HistoryPoint = { date: string; score: number | null; components?: Record<string, number> };
type Speed = { builds: Array<{ phase: string; ttfwSec: number | null; activeSec: number }> };
const snap = dashboard as unknown as Snapshot;
const hist = history as unknown as HistoryPoint[];
const speed = rawSpeed as unknown as Speed;
const pct = (v: number | null | undefined) => v === null || v === undefined ? '—' : `${Math.round(v * 100)}%`;
const mmss = (sec: number | null) => sec === null ? '—' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const codeTtfw = speed.builds.filter(b => b.phase === 'code' && b.ttfwSec !== null).map(b => b.ttfwSec as number);
const SIGNALS: Array<[string, string]> = [['componentReadiness', 'Component readiness'], ['figmaAlignment', 'Figma alignment'], ['agentReliability', 'Agent reliability'], ['ruleCompliance', 'Rule compliance'], ['governanceCoverage', 'Governance coverage'], ['accessibility', 'Accessibility']];
const small = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' } as const;
const grid = (min: number) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 'var(--helix-spacing-m)' });

function Tile({ label, value, detail, scored, size = 'xl' }: { label: string; value: string; detail: string; scored: boolean; size?: 'xl' | 'l' }) {
  return (
    <Card>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)' }}>
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
          <span style={{ color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>{label}</span>
          <Badge size="xs" variant={scored ? 'success' : 'neutral'} label={scored ? 'Scored' : 'Report'} />
        </span>
        <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: `var(--helix-textStyle-heading-${size}-bold-fontSize)` }}>{value}</strong>
        <span style={small}>{detail}</span>
      </div>
    </Card>
  );
}

function MetricsDashboard() {
  const stable = snap.components.byStatus.stable ?? 0;
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Overview"
        description="Helix's numbers at a glance — the latest value of every metric, as cards. Scored metrics feed the health score; reports are shown but never scored. The Catalogue story lists how each one is measured."
      />
      <div style={grid(220)}>
        <Tile label="Health score" value={pct(snap.healthScore)} detail="Average of the six signals below" scored />
        <Tile label="Components" value={`${stable}/${snap.components.total}`} detail={`stable · ${snap.components.byStatus.beta ?? 0} beta · ${snap.components.byStatus.draft ?? 0} draft`} scored />
        <Tile label="TTFW — median" value={mmss(median(codeTtfw))} detail={`Time to first write over ${codeTtfw.length} code builds (AI/Speed)`} scored={false} />
        <Tile label="Accessibility" value={`${accessibility.score}%`} detail={`${accessibility.meetsMinimum} components meet the minimum`} scored />
      </div>
      <Card header="Health score over time">
        <Chart variant="area" label="Design-system health score" description="Each point is a quality snapshot (pnpm quality snapshot)." categories={hist.map(h => h.date)} series={[{ name: 'Health score (%)', data: hist.map(h => h.score === null ? null : Math.round(h.score * 100)) }]} />
      </Card>
      <div style={grid(170)}>
        {SIGNALS.map(([key, label]) => <Tile key={key} size="l" label={label} value={pct(snap.healthScoreBreakdown[key])} detail="Health signal" scored />)}
      </div>
      <Card header="Components by status">
        <Chart variant="stacked-bar" label="Components by status" description="How many components were draft, beta and stable at each snapshot." categories={hist.map(h => h.date)} series={['stable', 'beta', 'draft'].map(k => ({ name: k, data: hist.map(h => h.components?.[k] ?? 0) }))} />
      </Card>
      <div style={grid(220)}>
        <Tile label="Figma" value={`${snap.figma.synced ?? 0}`} detail={`aligned · ${snap.figma.stale ?? 0} out of date · ${snap.figma.missing ?? 0} missing · ${snap.figma.exempt ?? 0} not required`} scored />
        <Tile label="Eval pass rate" value={pct(snap.evals.passRate)} detail={`${snap.evals.generations} current answers · ${snap.evals.promptsCovered} tasks`} scored />
        <Tile label="AI readability" value={`${readiness.readable.score}`} detail={readiness.score === null ? 'Overall not rated yet: not enough eval answers' : `Overall ${readiness.score}`} scored={false} />
        <Tile label="Tokens" value={`${snap.tokens.defined}`} detail={`${tokenAudit.totals.hardcodedColors} hardcoded colors · ${tokenAudit.totals.hardcodedDimensions} hardcoded sizes in component CSS`} scored={false} />
      </div>
      <span style={small}>Snapshot of {new Date(snap.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} — refresh with <code>pnpm quality snapshot</code>.</span>
    </div>
  );
}

function AllMetricsPage() {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Overview — catalogue"
        description="Every number Helix measures about itself: what it means, which page shows it and the command that refreshes it. Scored metrics feed the health score; the rest are reports — a person’s review never counts in a score."
      />
      {GROUPS.map(group => (
        <Card key={group.title} header={group.title} padding="none">
          <Table>
            <TableHead>
              <tr data-helix-part="table-row">
                <TableHeaderCell>Metric</TableHeaderCell>
                <TableHeaderCell>What it measures</TableHeaderCell>
                <TableHeaderCell>Where to see it</TableHeaderCell>
                <TableHeaderCell>Refresh</TableHeaderCell>
                <TableHeaderCell>Data</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody data-helix-part="table-body">
              {group.rows.map(row => (
                <tr key={row.metric} data-helix-part="table-row">
                  <TableCell>
                    <span style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)', justifyItems: 'start' }}>
                      <strong>{row.metric}</strong>
                      <Badge size="xs" variant={row.scored ? 'success' : 'neutral'} label={row.scored ? 'Scored' : 'Report'} />
                    </span>
                  </TableCell>
                  <TableCell>{row.measures}</TableCell>
                  <TableCell>{row.page}</TableCell>
                  <TableCell><code>{row.command}</code></TableCell>
                  <TableCell><code>{row.source}</code></TableCell>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ))}
    </div>
  );
}

const meta: Meta = { title: 'Metrics/Overview', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Dashboard: Story = { render: () => <MetricsDashboard /> };
export const Catalogue: Story = { render: () => <AllMetricsPage /> };
