import { useEffect, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { IconSearch } from '@tabler/icons-react';
import { Badge, Card, Chart, Input, Menu, SegmentedControl, Select, Table as DataTable, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '@helixds/react';
import report from '../../../quality/accessibility.json';
import rawHistory from '../../../quality/accessibility-history.json';
import { StoryHeader } from './_shared/StoryHeader';
import { DAYS, shortDate } from './_shared/metrics-data';

// Data from `pnpm a11y` (scripts/a11y.ts): every accessibility check, run on every component in code — Figma
// isn't involved. Each check runs on its own too (`pnpm a11y:<check> [Name,…]`), and this page shows the latest
// result of each, with the date it ran, what it measures and the command that re-runs it.

type Status = 'pass' | 'fail' | 'n/a' | 'pending';
type Result = { status: Status; details: string[]; checkedAt: string };
type CheckDef = { id: string; label: string; wcag: string; kind: 'static' | 'browser' | 'review'; how: string; command: string };
type Summary = { id: string; pass: number; fail: number; na: number; pending: number };

const checks = report.checks as CheckDef[];
const summary = report.summary as Summary[];
const components = report.components as Record<string, Record<string, Result>>;
const names = Object.keys(components);
const scores = report.scores as Record<string, { score: number | null; passed: number; applicable: number; meetsMinimum: boolean }>;

const muted = { color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' };
const mono = { fontFamily: 'var(--font-mono)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' };
const VARIANT: Record<Status, 'success' | 'danger' | 'neutral' | 'warning'> = { pass: 'success', fail: 'danger', 'n/a': 'neutral', pending: 'warning' };
const TEXT: Record<Status, string> = { pass: 'Pass', fail: 'Fail', 'n/a': 'n/a', pending: 'Pending' };
const KIND: Record<CheckDef['kind'], string> = { static: 'Contract + stories (no browser)', browser: 'Real browser', review: 'Review (not blocking)' };

// Pass rate among components the check applies to and has run on — n/a and pending are shown, never counted as passes.
const rate = (s: Summary) => (s.pass + s.fail ? Math.round((s.pass / (s.pass + s.fail)) * 100) : null);
const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function StatusBadge({ r }: { r: Result | undefined }) {
  const status = r?.status ?? 'pending';
  return <Badge variant={VARIANT[status]} label={TEXT[status]} />;
}

// One field to search AND pick a component (an editable combobox, WAI-ARIA APG): typing filters the list,
// Arrow Up/Down move through it, Enter or a click picks, Escape closes. Built from Helix's own Input (the
// field) and Menu (the list) — Helix has no searchable select yet.
function ComponentPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const failing = (n: string) => checks.filter(c => c.kind !== 'review' && components[n]?.[c.id]?.status === 'fail').length; // reviews aren't scored
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);
  // The list hangs from the whole field (icon included), so it spans the search box edge to edge.
  const fieldRef = useRef<HTMLElement | null>(null);
  useEffect(() => { fieldRef.current = inputRef.current?.closest<HTMLElement>('[data-helix-part="input-wrapper"]') ?? inputRef.current; }, []);
  const menuId = 'a11y-component-list';
  // While the text is the picked name, show every component; once edited, only the matches.
  const matches = text === value ? names : names.filter(n => n.toLowerCase().includes(text.trim().toLowerCase()));
  const pick = (n: string) => { onChange(n); setText(n); setOpen(false); setActive(undefined); };
  const move = (step: number) => {
    if (!matches.length) return;
    setOpen(true);
    const i = active ? matches.indexOf(active) : -1;
    setActive(matches[(i + step + matches.length) % matches.length]);
  };
  return (
    <div style={{ maxWidth: 360 }}>
      <Input
        ref={inputRef}
        label="Component"
        icon={IconSearch}
        placeholder="Search or pick a component"
        description={`${matches.length} of ${names.length} components`}
        value={text}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={menuId}
        aria-activedescendant={open && active ? `${menuId}-option-${active}` : undefined}
        onFocus={e => { e.target.select(); setOpen(true); }}
        onClick={() => setOpen(true)}
        onBlur={() => { setOpen(false); setText(value); }}
        onChange={e => { setText(e.target.value); setOpen(true); setActive(undefined); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
          else if (e.key === 'Enter') { e.preventDefault(); const n = active ?? (matches.length === 1 ? matches[0] : undefined); if (n) pick(n); }
          else if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); setText(value); }
        }}
      />
      <Menu
        id={menuId}
        expanded={open && matches.length > 0}
        anchorRef={fieldRef}
        options={matches.map(n => ({ value: n, label: n, ...(failing(n) ? { labelEnd: `${failing(n)} failing` } : {}) }))}
        value={value}
        {...(active ? { activeValue: active } : {})}
        onSelect={pick}
      />
    </div>
  );
}

// The picked component's every check: result, why, when it ran, and how to re-run it.
function ComponentDetails() {
  const failing = (n: string) => checks.filter(c => c.kind !== 'review' && components[n]?.[c.id]?.status === 'fail').length; // reviews aren't scored
  const [current, setCurrent] = useState<string>(names.find(n => failing(n)) ?? names[0]!);
  return (
    <section style={{ display: 'grid', gap: 'var(--helix-spacing-s)' }}>
      <h2 style={{ margin: 0, fontSize: 'var(--helix-textStyle-heading-l-bold-fontSize)' }}>Component details</h2>
      <ComponentPicker value={current} onChange={setCurrent} />
      <DataTable>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Check</TableHeaderCell>
            <TableHeaderCell>Result</TableHeaderCell>
            <TableHeaderCell>Why</TableHeaderCell>
            <TableHeaderCell>Checked</TableHeaderCell>
            <TableHeaderCell>Re-run</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {checks.map(c => {
            const r = components[current]?.[c.id];
            return (
              <TableRow key={c.id}>
                <TableCell><strong>{c.label}</strong><div style={muted}>WCAG {c.wcag}</div></TableCell>
                <TableCell><StatusBadge r={r} /></TableCell>
                <TableCell><pre style={{ ...mono, margin: 0, whiteSpace: 'pre-wrap' }}>{r?.details.length ? r.details.join('\n') : r?.status === 'pass' ? c.how : '—'}</pre></TableCell>
                <TableCell><span style={muted}>{r ? fmt(r.checkedAt) : 'never'}</span></TableCell>
                <TableCell><code style={mono}>{c.command} {current}</code></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </DataTable>
    </section>
  );
}

// ── By day: each `pnpm a11y` run saves the day's state (quality/accessibility-history.json, last run of the day).
type HistoryDay = { date: string; commit: string; generatedAt: string; score: number | null; meetsMinimum: number; components: Record<string, { score: number | null; checks: Record<string, Status> }> };
const historyDays = rawHistory as HistoryDay[];
const longDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function ByDay() {
  const [date, setDate] = useState(historyDays.at(-1)?.date ?? '');
  const i = historyDays.findIndex(d => d.date === date);
  const day = historyDays[i];
  const prev = i > 0 ? historyDays[i - 1] : undefined;
  // Every component × check whose status differs from the previous recorded day.
  const changes = !day || !prev ? [] : Object.entries(day.components).flatMap(([name, c]) =>
    checks.filter(ch => (prev.components[name]?.checks[ch.id] ?? 'pending') !== c.checks[ch.id])
      .map(ch => ({ name, check: ch, before: (prev.components[name]?.checks[ch.id] ?? 'pending') as Status, after: c.checks[ch.id] as Status })));
  const added = !day || !prev ? [] : Object.keys(day.components).filter(n => !prev.components[n]);
  return (
    <section style={{ display: 'grid', gap: 'var(--helix-spacing-s)' }}>
      <h2 style={{ margin: 0, fontSize: 'var(--helix-textStyle-heading-l-bold-fontSize)' }}>By day</h2>
      <span style={muted}>Each run of <code style={mono}>pnpm a11y</code> saves that day’s results (the last run of the day). Pick a day to see it and what changed since the previous test.</span>
      <div style={{ maxWidth: 360 }}>
        <Select label="Day" options={[...historyDays].reverse().map(d => ({ value: d.date, label: longDate(d.date), labelEnd: `${d.score ?? '—'}/100` }))} value={date} onChange={setDate} />
      </div>
      {!day ? <span style={muted}>No runs recorded yet.</span> : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
            <Card header="Score that day"><strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{day.score ?? '—'} / 100</strong>
              {prev ? <div style={muted}>{day.score === prev.score ? 'Same as' : (day.score ?? 0) > (prev.score ?? 0) ? `Up ${(day.score ?? 0) - (prev.score ?? 0)} from` : `Down ${(prev.score ?? 0) - (day.score ?? 0)} from`} {longDate(prev.date)}</div> : null}
            </Card>
            <Card header="Meet every check"><strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{day.meetsMinimum} / {Object.keys(day.components).length}</strong><div style={muted}>components</div></Card>
            <Card header="Tested"><strong>{fmt(day.generatedAt)}</strong><div style={muted}>Helix version {day.commit}</div></Card>
          </div>
          {!prev ? <span style={muted}>This is the first recorded day — nothing to compare with yet.</span>
            : !changes.length && !added.length ? <span style={muted}>Nothing changed since {longDate(prev.date)}.</span> : (
              <DataTable>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Component</TableHeaderCell>
                    <TableHeaderCell>Check</TableHeaderCell>
                    <TableHeaderCell>{longDate(prev.date)}</TableHeaderCell>
                    <TableHeaderCell>{longDate(day.date)}</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {added.map(n => (
                    <TableRow key={`new-${n}`}><TableCell><strong>{n}</strong></TableCell><TableCell>New component</TableCell><TableCell>—</TableCell><TableCell><Badge variant="neutral" label={`${day.components[n]!.score ?? '—'}`} /></TableCell></TableRow>
                  ))}
                  {changes.map(c => (
                    <TableRow key={`${c.name}-${c.check.id}`}>
                      <TableCell><strong>{c.name}</strong></TableCell>
                      <TableCell>{c.check.label}</TableCell>
                      <TableCell><Badge variant={VARIANT[c.before]} label={TEXT[c.before]} /></TableCell>
                      <TableCell><Badge variant={VARIANT[c.after]} label={TEXT[c.after]} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            )}
        </>
      )}
    </section>
  );
}

function AccessibilityTable() {
  const blocking = summary.filter(s => checks.find(c => c.id === s.id)?.kind !== 'review');
  const failing = blocking.reduce((n, s) => n + s.fail, 0);
  const allPass = names.filter(n => checks.filter(c => c.kind !== 'review').every(c => ['pass', 'n/a'].includes(components[n]?.[c.id]?.status ?? 'pending')));
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
      <StoryHeader
        title="Accessibility — table"
        description="Every accessibility check, run on every component in code, and every component's result. Each check is independent: run it alone with pnpm a11y:<check> [Name,…], or all at once with pnpm a11y. Reviews (AI visual, human) are recorded for people and never block."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <Card header="Accessibility score">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{report.score ?? '—'} / 100</strong>
            <span style={muted}>Average of the component scores below — each one the % of automatic checks that apply to it and pass (not run = not passed; reviews aren’t scored). Feeds the Health Score.</span>
          </div>
        </Card>
        <Card header="Automatic checks">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{allPass.length} / {names.length} components</strong>
            <span style={muted}>pass every automatic check that applies to them · {failing} failing result{failing === 1 ? '' : 's'}</span>
          </div>
        </Card>
        <Card header="Human review">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <strong style={{ fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{summary.find(s => s.id === 'human')!.pass} / {names.length}</strong>
            <span style={muted}>reviewed by a person with a real screen reader. Record one with <code style={mono}>pnpm a11y:review</code>.</span>
          </div>
        </Card>
        <Card header="Last run">
          <div style={{ display: 'grid', gap: 'var(--helix-spacing-xs)' }}>
            <strong>{fmt(report.generatedAt)}</strong>
            <span style={muted}>Helix version {report.commit}. Each check below shows when it last ran.</span>
          </div>
        </Card>
      </div>

      <section style={{ display: 'grid', gap: 'var(--helix-spacing-s)' }}>
        <h2 style={{ margin: 0, fontSize: 'var(--helix-textStyle-heading-l-bold-fontSize)' }}>The checks</h2>
        <DataTable>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Check</TableHeaderCell>
              <TableHeaderCell>WCAG</TableHeaderCell>
              <TableHeaderCell>Pass rate</TableHeaderCell>
              <TableHeaderCell>Components</TableHeaderCell>
              <TableHeaderCell>What it measures</TableHeaderCell>
              <TableHeaderCell>Run it</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {checks.map(c => {
              const s = summary.find(x => x.id === c.id)!;
              const r = rate(s);
              return (
                <TableRow key={c.id}>
                  <TableCell><strong>{c.label}</strong><div style={muted}>{KIND[c.kind]}</div></TableCell>
                  <TableCell>{c.wcag}</TableCell>
                  <TableCell>
                    <Badge variant={r === null ? 'neutral' : r === 100 ? 'success' : 'danger'} label={r === null ? 'not run' : `${r}%`} />
                  </TableCell>
                  <TableCell><span style={muted}>{s.pass} pass · {s.fail} fail · {s.na} n/a · {s.pending} pending</span></TableCell>
                  <TableCell><span style={muted}>{c.how}</span></TableCell>
                  <TableCell><code style={mono}>{c.command}</code></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </DataTable>
      </section>

      <section style={{ display: 'grid', gap: 'var(--helix-spacing-s)' }}>
        <h2 style={{ margin: 0, fontSize: 'var(--helix-textStyle-heading-l-bold-fontSize)' }}>Every component, every check</h2>
        <div style={{ overflowX: 'auto' }}>
          <DataTable>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Component</TableHeaderCell>
                <TableHeaderCell>Score</TableHeaderCell>
                {checks.map(c => <TableHeaderCell key={c.id}>{c.label}</TableHeaderCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {names.map(n => (
                <TableRow key={n}>
                  <TableCell><strong>{n}</strong></TableCell>
                  <TableCell>
                    <Badge variant={scores[n]?.meetsMinimum ? 'success' : 'danger'} label={`${scores[n]?.score ?? '—'}`} />
                  </TableCell>
                  {checks.map(c => <TableCell key={c.id}><StatusBadge r={components[n]?.[c.id]} /></TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
        </div>
      </section>

      <ComponentDetails />
    </div>
  );
}

// Graph: the same results as charts — the pass rate of each check, and the score by day (the same daily values as
// the Health Score page, _shared/metrics-data.ts: a day with no run keeps the day before's score).
const RANGES = { '30': 30, '90': 90, all: Infinity } as const;
function AccessibilityGraph() {
  // A check nobody has run yet has no rate — it's left out of the chart rather than drawn as 0%.
  const rated = checks.filter(c => rate(summary.find(s => s.id === c.id)!) !== null);
  const [range, setRange] = useState<keyof typeof RANGES>('30');
  const days = DAYS.slice(-Math.min(DAYS.length, RANGES[range]));
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
      <StoryHeader
        title="Accessibility — graph"
        description="The accessibility results as charts: how many components pass each check, and how the Accessibility score changed day by day. Pick a day below to see what changed since the run before."
      />
      <Card header="Pass rate per check">
        <Chart
          variant="bar"
          label="Pass rate per accessibility check"
          description="Per check, the share of components that pass, among those it applies to and has run on. Doesn't-apply and pending results aren't counted as passes — the Table story shows them."
          categories={rated.map(c => c.label)}
          series={[{ name: 'Components passing (%)', data: rated.map(c => rate(summary.find(s => s.id === c.id)!)) }]}
        />
      </Card>
      <Card header={<div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-m)' }}><span>Accessibility score by day</span>
        <SegmentedControl label="Range" value={range} onChange={v => setRange(v as keyof typeof RANGES)} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'All' }]} /></div>}>
        <Chart variant="area" label="Accessibility score by day (%)" description="The Accessibility score each day, after that day's last run of pnpm a11y. A day with no run keeps the day before's score."
          categories={days.map(d => shortDate(d.date))} series={[{ name: 'Accessibility (%)', data: days.map(d => d.accessibility) }]} />
      </Card>
      <ByDay />
    </div>
  );
}

const meta: Meta = { title: 'Metrics/Accessibility', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Table: Story = { render: () => <AccessibilityTable /> };
export const Graph: Story = { render: () => <AccessibilityGraph /> };
