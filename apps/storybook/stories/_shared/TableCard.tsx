// Every table on a Storybook page (Metrics, Status, Usage…) goes through this block, so they all look the same
// (owner 2026-12-16): a Helix Card with a border, its title in the Card header, the table edge to edge inside it, and
// the first and last column lined up with the title — the cell padding on the outer edges is the Card's own padding.
// Not a story file: stories import it. Put controls (a picker, a period switch) in `actions`, on the title's row.
import type { ReactNode } from 'react';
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

export function TableCard({ title, actions, scroll = false, children }: { title: ReactNode; actions?: ReactNode; scroll?: boolean; children: ReactNode }) {
  return (
    <div data-table-card="" style={{ minWidth: 0 }}>
      <style>{CSS}</style>
      <Card header={<CardTitle title={title} actions={actions} />} padding="none">
        {/* scroll: a wide table scrolls sideways inside the card (it then can't show tooltips above its header) */}
        {scroll ? <div style={{ overflowX: 'auto' }}>{children}</div> : children}
      </Card>
    </div>
  );
}
