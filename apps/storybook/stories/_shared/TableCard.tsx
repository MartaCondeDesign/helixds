// Every table on a Storybook page (Metrics, Status, Usage…) goes through this block, so they all look the same
// (owner 2026-12-16): a Helix Card with a border, its title in the Card header, the table edge to edge inside it, and
// the first and last column lined up with the title — the cell padding on the outer edges is the Card's own padding.
// Not a story file: stories import it. Put controls (a picker, a period switch) in `actions`, on the title's row.
import { useId, type ReactNode } from 'react';
import { Card } from '@helixds/react';

const CSS = `
[data-table-card] [data-helix-part="card-root"] { overflow: visible; }
[data-table-card] :is(th, td):first-child { padding-left: var(--helix-card-padding) !important; }
[data-table-card] :is(th, td):last-child { padding-right: var(--helix-card-padding) !important; }
[data-table-card] table { width: 100%; border-collapse: collapse; }
[data-table-card] tbody tr:last-child td { padding-bottom: var(--helix-card-padding) !important; }
[data-table-card] tbody tr:last-child { border-bottom: none !important; }
`;

// A title row: the title on the left, the actions on the right; on a narrow page the actions wrap under it.
export function CardTitle({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  if (!actions) return <>{title}</>;
  return (
    <span style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--helix-spacing-m)' }}>
      <span>{title}</span>
      {/* row-reverse: the first action stays on the right, the next ones wrap below it */}
      <span style={{ display: 'flex', flexWrap: 'wrap', flexDirection: 'row-reverse', alignItems: 'center', gap: 'var(--helix-spacing-s)', fontWeight: 'normal' }}>{actions}</span>
    </span>
  );
}

// columns: fixed widths, one per column (e.g. ['20%', '14%', 'auto']). Use it when a cell opens or closes (an
// Accordion): the columns then keep the same width collapsed and expanded (owner 2026-12-16) instead of reflowing.
// description: a note that belongs to this table (e.g. why a column has no data yet), under its title.
export function TableCard({ title, description, actions, scroll = false, columns, children }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; scroll?: boolean; columns?: string[]; children: ReactNode }) {
  const id = useId().replace(/:/g, '');
  const fixed = columns
    ? `[data-table-card="${id}"] table { table-layout: fixed; }\n` + columns.map((w, i) => `[data-table-card="${id}"] th:nth-child(${i + 1}) { width: ${w}; }`).join('\n')
    : '';
  return (
    <div data-table-card={id} style={{ minWidth: 0 }}>
      <style>{CSS + fixed}</style>
      <Card header={description
        ? <span style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)' }}>
            <CardTitle title={title} actions={actions} />
            <span style={{ fontWeight: 'normal', color: 'var(--helix-color-text-neutral-light)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)' }}>{description}</span>
          </span>
        : <CardTitle title={title} actions={actions} />} padding="none">
        {/* scroll: a wide table scrolls sideways inside the card (it then can't show tooltips above its header) */}
        {scroll ? <div style={{ overflowX: 'auto' }}>{children}</div> : children}
      </Card>
    </div>
  );
}

// A table inside a padded Card, next to a chart or a sentence (Eval Results…): the outer cells lose their side
// padding, so the first column lines up with the Card's title and text (owner 2026-12-16), same as TableCard.
const IN_CARD_CSS = `
[data-table-in-card] :is(th, td):first-child { padding-left: 0 !important; }
[data-table-in-card] :is(th, td):last-child { padding-right: 0 !important; }
[data-table-in-card] table { width: 100%; }
`;
export function InCardTable({ children }: { children: ReactNode }) {
  return <div data-table-in-card=""><style>{IN_CARD_CSS}</style>{children}</div>;
}
