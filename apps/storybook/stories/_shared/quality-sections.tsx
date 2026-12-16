// The agent eval sections of Metrics/AI/Evals. Not a story file: the story imports these.
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Card, Chart, IconButton, Input, SegmentedControl, Table, TableCell, TableHead, TableHeaderCell } from '@helixds/react';
import rawSnapshot from '../../../../quality/dashboard.json';
import { IconCalendar, IconChartBar, IconChevronLeft, IconChevronRight, IconTable } from '@tabler/icons-react';
import { StoryHeader } from './StoryHeader';
import { InCardTable } from './TableCard';


// One row per context level (evals/ladder.json) — `pnpm quality snapshot` computes it from the eval runs.
type LadderLevel = { variant: string; label: string; detail: string; answers: number; tasks: number; passRate: number | null; meanScore: number | null; tokensPerAnswer: number | null; totalTokens: number | null };
// One day × context level of eval answers: counts and summed score, so months can be averaged exactly.
type LadderDay = { date: string; variant: string; answers: number; scoreSum: number; passed: number; tasks: string[]; tokenSum: number; measured: number };
// One eval round compared with the one before it — computed by `pnpm quality snapshot`, nothing manual.
type RoundStats = { answers: number; passRate: number; meanScore: number };
type RoundImprovement = { id: string; date: string; previous: string; commit: string; commits: string[]; uncommitted: boolean; tasksCompared: number; levels: Array<{ variant: string; label: string; before: RoundStats; after: RoundStats }>; verdict: 'better' | 'worse' | 'same' | 'not comparable'; meanDelta: number | null };
// One recorded measurement round (evals/rounds.json) — what each level scored and cost that time.
type LadderRound = { id: string; date: string; commit: string; runs: number; tasks: string[]; levels: Array<{ variant: string; label: string; answers: number; passRate: number | null; meanScore: number | null; tokensPerAnswer: number | null; totalTokens: number | null }> };

type DashboardSnapshot = {
  generatedAt: string;
  components: { total: number; byStatus: Record<string, number> };
  figma: Record<string, number>;
  tokens: { defined: number };
  healthScore: number | null;
  healthScoreBreakdown: Record<string, number | null>;
  evals: { generations: number; passRate: number | null; promptsCovered: number; globalChecks: Array<{ id: string; label: string; failed: number; rate: number }>; ladder?: LadderLevel[]; rounds?: LadderRound[]; daily?: LadderDay[]; improvements?: RoundImprovement[] };
  weekly: { from: string; to: string; evals: { passRate: number | null } };
  changes: Array<{ id: string; date: string; area: string; summary: string; status: string }>;
};

const snapshot = rawSnapshot as unknown as DashboardSnapshot;

const pct = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)}%`;
const fmtTokens = (n: number | null) => n === null ? '—' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(Math.round(n));
const riskLabel: Record<string, string> = {
  'hardcoded-color': 'Colores escritos fuera de tokens',
  'hardcoded-size': 'Tamaños fijos sin tokens',
  'inline-style': 'Estilos fuera de Helix',
  'raw-div': 'Layout manual sin componentes Helix',
  'raw-icon': 'Icono sin el componente Icon de Helix',
  'icon-element-prop': 'Icono pasado de forma incorrecta',
  'on-press': 'Usó onPress en vez de onClick',
  'raw-native-control': 'Control HTML nativo en vez de componente Helix',
};

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <Card>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)' }}>
        <span style={{ color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>{label}</span>
        <strong style={{ color: 'var(--helix-color-text-neutral)', fontSize: 'var(--helix-textStyle-heading-xl-bold-fontSize)' }}>{value}</strong>
        <span style={{ color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>{detail}</span>
      </div>
    </Card>
  );
}

export function EvalsPage() {
  const risks = snapshot.evals.globalChecks.filter(check => check.failed > 0).sort((a, b) => b.failed - a.failed);
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)', maxWidth: '1200px' }}>
      <StoryHeader
        title="Evals"
        description="How well AI agents build with Helix: the same tasks answered with more or less Helix context, how often each answer passes, what it costs in tokens, which Helix rules agents break most, and whether each round of changes made them better or worse. Refresh with pnpm eval:report and pnpm quality snapshot."
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
        <Metric label="Eval pass rate" value={pct(snapshot.evals.passRate)} detail={`${snapshot.evals.generations} current answers · ${snapshot.evals.promptsCovered} tasks — latest round of each, since the last breaking change, control group left out`} />
        <Metric label="Improvement rounds" value={(snapshot.evals.improvements ?? []).length} detail="Eval rounds compared with the one before" />
      </div>
      {snapshot.evals.ladder?.length ? <EvalResults levels={snapshot.evals.ladder} days={snapshot.evals.daily ?? []} rounds={snapshot.evals.rounds ?? []} /> : null}
      <Card header="Agent Generation Risks">
        {risks.length ? (
          // [CUSTOM] A bounded table keeps a long risk list readable without making the dashboard unbounded.
          <div style={{ maxHeight: '24rem', overflowY: 'auto' }}>
            <InCardTable><Table>
              <TableHead><tr data-helix-part="table-row"><TableHeaderCell>Rule</TableHeaderCell><TableHeaderCell>Occurrences</TableHeaderCell><TableHeaderCell>Rate</TableHeaderCell><TableHeaderCell>Priority</TableHeaderCell></tr></TableHead>
              <tbody data-helix-part="table-body">
                {risks.map(risk => (
                  <tr key={risk.id} data-helix-part="table-row">
                    <TableCell>{riskLabel[risk.id] ?? risk.label}</TableCell><TableCell>{risk.failed}/{snapshot.evals.generations}</TableCell><TableCell>{pct(risk.rate)}</TableCell>
                    <TableCell><Badge variant={risk.rate >= 0.15 ? 'danger' : 'warning'} label={risk.rate >= 0.15 ? 'Review now' : 'Monitor'} /></TableCell>
                  </tr>
                ))}
              </tbody>
            </Table></InCardTable>
          </div>
        ) : <p style={{ color: 'var(--helix-color-text-neutral-light)' }}>No agent-rule failures are recorded in this snapshot.</p>}
      </Card>


      <ImprovementHistory improvements={snapshot.evals.improvements ?? []} />
      <p style={{ margin: 0, color: 'var(--helix-color-text-neutral-lightest)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>
        Snapshot generated {new Date(snapshot.generatedAt).toLocaleString()} · rolling eval window {snapshot.weekly.from}–{snapshot.weekly.to}
      </p>
    </div>
  );
}

// Eval results — one card for "how do agents do at each context level" and "how did that change over
// time". The chart groups by level (bare … full repo): each block holds a bar per measure (answers, tasks,
// pass rate, mean score, tokens). A date picker narrows every number to that exact day (from the
// snapshot's per-day buckets); "All time" clears it. The icon toggle swaps the chart for the same numbers
// as tables. A level with no answers in the period has no bars.
function EvalResults({ levels, days, rounds }: { levels: LadderLevel[]; days: LadderDay[]; rounds: LadderRound[] }) {
  const [view, setView] = useState('chart');
  // '' = all time; otherwise a YYYY-MM-DD local date, the same keys the snapshot's day buckets use.
  // `preview` is the day under the pointer (or keyboard focus) in the calendar: the card shows it without
  // committing, so sweeping across days compares them; leaving the calendar returns to `date`.
  const [date, setDate] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? date;
  const dayLabel = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00:00`));
  const dates = [...new Set(days.map(day => day.date))].sort();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const inPeriod = (day: LadderDay) => !shown || day.date === shown;

  // Each level's numbers for the period: sums over its day buckets, divided once — every answer weighs the same.
  const stats = levels.map(level => {
    const inLevel = days.filter(day => day.variant === level.variant && inPeriod(day));
    const answers = inLevel.reduce((sum, day) => sum + day.answers, 0);
    const measured = inLevel.reduce((sum, day) => sum + day.measured, 0);
    return {
      level,
      answers,
      tasks: new Set(inLevel.flatMap(day => day.tasks)).size,
      passRate: answers ? inLevel.reduce((sum, day) => sum + day.passed, 0) / answers : null,
      meanScore: answers ? inLevel.reduce((sum, day) => sum + day.scoreSum, 0) / answers : null,
      tokensPerAnswer: measured ? inLevel.reduce((sum, day) => sum + day.tokenSum, 0) / measured : null,
    };
  });
  const bars = (value: (row: typeof stats[number]) => number | null) => stats.map(row => (row.answers ? value(row) : null));
  const periodName = shown ? dayLabel(shown) : 'all time';
  const empty = stats.every(row => !row.answers);
  const roundLabel = (round: LadderRound) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(round.date));
  const roundTokens = (round: LadderRound) => round.levels.reduce((sum, level) => sum + (level.totalTokens ?? 0), 0);
  const periodRounds = rounds.filter(round => !shown || round.date.startsWith(shown));

  return (
    <Card header={<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-m)', flexWrap: 'wrap' }}><span>Eval Results</span><div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-s)' }}><Button size="m" variant="secondary" disabled={!date} onClick={() => setDate('')}>All time</Button><EvalDatePicker value={date} onChange={setDate} onPreview={setPreview} dataDates={dates} min={dates[0] ?? today} max={today} /><SegmentedControl label="Eval results view" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart view', icon: IconChartBar }, { value: 'table', label: 'Table view', icon: IconTable }]} /></div></div>}>
      {preview && <p style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>Previewing {periodName} — click the day to keep it.</p>}
      {empty && <p style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>{shown ? `No evals were run on ${periodName}. Pick another date, or All time.` : 'No eval answers are counted yet.'}</p>}
      {view === 'chart' ? (
        <Chart variant="bar" label={`Eval results by context level — ${periodName}`} description="One block per context level the agent was given; in each block, a bar per measure — answers and tasks measured, the share of answers that pass (%), their mean score (0–100) and the tokens one answer cost, in thousands. Pick a date to see that day alone, or All time; hide a measure from the legend to compare the rest. Levels with no answers in the period have no bars." height={300} categories={levels.map(level => level.label)} series={[
          { name: 'Answers', data: bars(row => row.answers) },
          { name: 'Tasks', data: bars(row => row.tasks) },
          { name: 'Pass rate (%)', data: bars(row => row.passRate === null ? null : Math.round(row.passRate * 100)) },
          { name: 'Mean score (0–100)', data: bars(row => row.meanScore === null ? null : Math.round(row.meanScore * 100)) },
          { name: 'Tokens / answer (k)', data: bars(row => row.tokensPerAnswer === null ? null : Math.round(row.tokensPerAnswer / 100) / 10) },
        ]} />
      ) : (
        <InCardTable>
          <Table>
            <TableHead><tr data-helix-part="table-row"><TableHeaderCell>Level</TableHeaderCell><TableHeaderCell>Answers</TableHeaderCell><TableHeaderCell>Tasks</TableHeaderCell><TableHeaderCell>Pass rate</TableHeaderCell><TableHeaderCell>Mean score</TableHeaderCell><TableHeaderCell>Tokens / answer</TableHeaderCell></tr></TableHead>
            <tbody data-helix-part="table-body">
              {stats.map(row => (
                <tr key={row.level.variant} data-helix-part="table-row">
                  <TableCell>{row.level.label}</TableCell>
                  {row.answers ? (
                    <>
                      <TableCell>{row.answers}</TableCell><TableCell>{row.tasks}</TableCell><TableCell>{pct(row.passRate)}</TableCell>
                      <TableCell>{row.meanScore === null ? '—' : Math.round(row.meanScore * 100)}</TableCell><TableCell>{fmtTokens(row.tokensPerAnswer)}</TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell><Badge variant="neutral" label="Not run" /></TableCell>
                      <TableCell>—</TableCell><TableCell>—</TableCell><TableCell>—</TableCell><TableCell>—</TableCell>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
          {periodRounds.length > 0 && (
            <Table>
              <TableHead><tr data-helix-part="table-row"><TableHeaderCell>Round</TableHeaderCell><TableHeaderCell>Commit</TableHeaderCell><TableHeaderCell>Tasks × runs</TableHeaderCell><TableHeaderCell>Answers</TableHeaderCell><TableHeaderCell>Tokens</TableHeaderCell></tr></TableHead>
              <tbody data-helix-part="table-body">
                {[...periodRounds].reverse().map(round => (
                  <tr key={round.id} data-helix-part="table-row">
                    <TableCell>{roundLabel(round)}</TableCell><TableCell>{round.commit.slice(0, 7)}</TableCell><TableCell>{round.tasks.length} × {round.runs}</TableCell>
                    <TableCell>{round.levels.reduce((sum, level) => sum + level.answers, 0)}</TableCell><TableCell>{fmtTokens(roundTokens(round) || null)}</TableCell>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </InCardTable>
      )}
    </Card>
  );
}

// [CUSTOM] Date picker with hover preview. Helix has no DatePicker — a popover calendar has no native
// element and needs its own ADR before it can join core (packages/core/CLAUDE.md) — and the browser's own
// date popup can't tell the page which day the pointer is on, so it can't preview. Built from Helix parts:
// the trigger is a read-only Helix Input (same look as every field), days are ghost Buttons, month arrows
// IconButtons, and the panel uses tokens only. Hover or focus a day to preview it, click or Enter to
// choose; days with evals carry a dot; arrows move by day/week, Escape closes.
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (iso: string) => new Date(`${iso}T12:00:00`);

function EvalDatePicker({ value, onChange, onPreview, dataDates, min, max }: { value: string; onChange: (iso: string) => void; onPreview: (iso: string | null) => void; dataDates: string[]; min: string; max: string }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => (value || dataDates[dataDates.length - 1] || max).slice(0, 7));
  const [focusIso, setFocusIso] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const withData = new Set(dataDates);
  const close = (restoreFocus = true) => {
    setOpen(false); onPreview(null); setFocusIso(null);
    if (restoreFocus) root.current?.querySelector<HTMLInputElement>('input')?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) close(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);
  useEffect(() => { if (open && focusIso) grid.current?.querySelector<HTMLButtonElement>(`[data-iso="${focusIso}"]`)?.focus(); }, [open, focusIso, month]);

  const first = fromIso(`${month}-01`);
  const lead = (first.getDay() + 6) % 7; // weeks start on Monday
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => toIso(new Date(first.getFullYear(), first.getMonth(), i + 1)))];
  const shiftMonth = (by: number) => setMonth(toIso(new Date(first.getFullYear(), first.getMonth() + by, 1)).slice(0, 7));
  const openAt = () => { const start = value || dataDates[dataDates.length - 1] || max; setMonth(start.slice(0, 7)); setFocusIso(start); setOpen(true); };
  const choose = (iso: string) => { onChange(iso); close(); };
  const move = (from: string, days: number) => {
    const next = fromIso(from); next.setDate(next.getDate() + days);
    const iso = toIso(next);
    if (iso < min || iso > max) return;
    setMonth(iso.slice(0, 7)); setFocusIso(iso); onPreview(iso);
  };
  const keys: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  // Weekday initials in the viewer's language, Monday first (5 Jan 2026 is a Monday).
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2026, 0, 5 + i)));

  return (
    <div ref={root} style={{ position: 'relative', width: '11rem' }}>
      <Input label="Date" hideLabel readOnly fullWidth placeholder="Pick a date" value={value ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(fromIso(value)) : ''} iconEnd={IconCalendar}
        aria-haspopup="dialog" aria-expanded={open} style={{ cursor: 'pointer' }}
        onClick={() => (open ? close(false) : openAt())}
        onKeyDown={event => { if (['Enter', ' ', 'ArrowDown'].includes(event.key)) { event.preventDefault(); openAt(); } }} />
      {open && (
        <div role="dialog" aria-label="Choose a date" onMouseLeave={() => onPreview(null)}
          onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}
          // Own regular weight: the panel sits inside the Card header, whose title weight would otherwise cascade.
          style={{ position: 'absolute', zIndex: 10, top: 'calc(100% + var(--helix-spacing-2xs))', right: 0, display: 'grid', fontWeight: 'var(--helix-textStyle-body-s-regular-fontWeight)', gap: 'var(--helix-spacing-xs)', padding: 'var(--helix-spacing-s)', background: 'var(--helix-color-fill-page)', border: '1px solid var(--helix-color-border-neutral)', borderRadius: 'var(--helix-radius-l)', boxShadow: 'var(--helix-shadow-m)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--helix-spacing-xs)' }}>
            <IconButton icon={IconChevronLeft} label="Previous month" variant="ghost" size="s" disabled={`${month}-01` <= min.slice(0, 7) + '-01'} onClick={() => shiftMonth(-1)} />
            <span aria-live="polite" style={{ fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)', fontWeight: 'var(--helix-textStyle-body-s-regular-fontWeight)', color: 'var(--helix-color-text-neutral)' }}>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(first)}</span>
            <IconButton icon={IconChevronRight} label="Next month" variant="ghost" size="s" disabled={month >= max.slice(0, 7)} onClick={() => shiftMonth(1)} />
          </div>
          <div ref={grid} role="group" aria-label="Days" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, var(--helix-spacing-xl))', gap: 'var(--helix-spacing-3xs)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>
            {weekdays.map(day => <span key={day} aria-hidden="true" style={{ textAlign: 'center', color: 'var(--helix-color-text-neutral-light)' }}>{day}</span>)}
            {cells.map((iso, index) => iso === null ? <span key={`lead-${index}`} /> : iso < min || iso > max ? (
              // Out of range (before the first eval, or in the future): plain muted text, not a disabled button.
              <span key={iso} aria-hidden="true" style={{ display: 'grid', placeItems: 'center', height: 'var(--helix-button-height-s)', color: 'var(--helix-color-text-disabled)' }}>{fromIso(iso).getDate()}</span>
            ) : (
              <Button key={iso} data-iso={iso} size="s" variant={iso === value ? 'primary' : 'ghost'}
                tabIndex={iso === (focusIso ?? value) ? 0 : -1}
                aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(fromIso(iso))}${withData.has(iso) ? ', evals run' : ''}`}
                aria-pressed={iso === value}
                onMouseEnter={() => onPreview(iso)} onFocus={() => onPreview(iso)}
                onKeyDown={event => { if (keys[event.key]) { event.preventDefault(); move(iso, keys[event.key]); } }}
                onClick={() => choose(iso)}>
                <span style={{ display: 'grid', justifyItems: 'center', lineHeight: 1 }}>
                  {fromIso(iso).getDate()}
                  <span aria-hidden="true" style={{ width: 'var(--helix-spacing-2xs)', height: 'var(--helix-spacing-2xs)', borderRadius: 'var(--helix-radius-full)', background: withData.has(iso) ? 'currentColor' : 'transparent' }} />
                </span>
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const verdictBadge: Record<RoundImprovement['verdict'], { variant: 'success' | 'danger' | 'neutral'; label: string }> = {
  better: { variant: 'success', label: 'Better' },
  worse: { variant: 'danger', label: 'Worse' },
  same: { variant: 'neutral', label: 'No change' },
  'not comparable': { variant: 'neutral', label: 'Not comparable' },
};

// Why a Metrics line moved, with nothing to record by hand: each eval round against the one before —
// the commits in between are what changed, the per-level score difference is what it did.
function ImprovementHistory({ improvements }: { improvements: RoundImprovement[] }) {
  const when = (date: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(date));
  const change = (commits: string[], uncommitted: boolean) => {
    const shown = commits.slice(0, 3).join(' · ');
    const more = commits.length > 3 ? ` · +${commits.length - 3} more` : '';
    const dirty = uncommitted ? `${commits.length ? ' · ' : ''}uncommitted edits` : '';
    return commits.length || uncommitted ? `${shown}${more}${dirty}` : 'No changes between rounds — run-to-run variation only';
  };
  return (
    <Card header="Improvement history">
      {improvements.length ? (
        <InCardTable><Table>
          <TableHead><tr data-helix-part="table-row"><TableHeaderCell>Round</TableHeaderCell><TableHeaderCell>What changed</TableHeaderCell><TableHeaderCell>Effect (mean score)</TableHeaderCell><TableHeaderCell>Result</TableHeaderCell></tr></TableHead>
          <tbody data-helix-part="table-body">
            {improvements.map(item => (
              <tr key={item.id} data-helix-part="table-row">
                <TableCell>{when(item.date)}</TableCell>
                <TableCell>{change(item.commits, item.uncommitted)}</TableCell>
                <TableCell>{item.levels.map(level => `${level.label} ${Math.round(level.before.meanScore * 100)}→${Math.round(level.after.meanScore * 100)}`).join(' · ') || '—'}{item.tasksCompared ? ` (${item.tasksCompared} task${item.tasksCompared > 1 ? 's' : ''})` : ''}</TableCell>
                <TableCell><Badge variant={verdictBadge[item.verdict].variant} label={verdictBadge[item.verdict].label} /></TableCell>
              </tr>
            ))}
          </tbody>
        </Table></InCardTable>
      ) : <p style={{ color: 'var(--helix-color-text-neutral-light)' }}>Fills in by itself from your second eval round on: each round is compared with the one before — the commits in between are what changed, the score difference per level is what it did.</p>}
    </Card>
  );
}
