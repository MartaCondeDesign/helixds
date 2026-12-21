// [CUSTOM] reason: a card you click to select (a filter tile with a big count). Helix has no selectable card yet, so
// this is a native <button aria-pressed>; every Storybook page that needs one uses this file (owner 2026-12-20).
//
// Looks (owner 2026-12-20): border always; hover changes only the fill, so it reads as clickable; selected = blue
// border and a light blue fill. `tone="muted"` starts gray (a different kind of count, e.g. discordances).
// A tile grows to fill its row; wrap a group of tiles in <TileRow> so they share the width. Not a story file.
import type { ReactNode } from 'react';
import { Tooltip } from '@helixds/react';

const CSS = `
[data-selectable-tile-wrap] { display: flex; flex: 1 1 0; min-width: var(--selectable-tile-min, 80px); }
[data-selectable-tile-wrap] > [data-helix-part="tooltip-root"] { flex: 1; }
[data-selectable-tile] {
  display: grid; gap: var(--helix-spacing-3xs); justify-items: start; align-content: start; text-align: left;
  width: 100%; cursor: pointer; font: inherit; color: var(--helix-color-text-neutral);
  padding: var(--helix-spacing-s); border-radius: var(--helix-radius-m);
  border: var(--helix-borderWidth-thin) solid var(--helix-color-border-neutral);
  background: var(--helix-color-fill-page);
  transition: background-color var(--helix-duration-fast) ease, border-color var(--helix-duration-fast) ease;
}
[data-selectable-tile]:hover { background: var(--helix-color-fill-secondary-interactive-default); }
[data-selectable-tile][data-tone="muted"] { background: var(--helix-color-fill-surface); }
[data-selectable-tile][data-tone="muted"]:hover { background: var(--helix-color-fill-secondary-interactive-hover); }
[data-selectable-tile][aria-pressed="true"],
[data-selectable-tile][aria-pressed="true"]:hover {
  border-color: var(--helix-color-border-focus);
  background: var(--helix-color-fill-primary-interactive-light-default);
}
[data-selectable-tile][aria-pressed="true"]:hover { background: var(--helix-color-fill-primary-interactive-light-hover); }
[data-selectable-tile]:focus-visible { outline: var(--helix-borderWidth-thick) solid var(--helix-color-border-focus); outline-offset: var(--helix-spacing-3xs); }
@media (prefers-reduced-motion: reduce) { [data-selectable-tile] { transition: none; } }
`;

export function SelectableTile({ selected, onClick, help, tone = 'default', minWidth, children }: {
  selected: boolean; onClick: () => void; help: string; tone?: 'default' | 'muted'; minWidth?: number; children: ReactNode;
}) {
  return (
    <span data-selectable-tile-wrap="" style={minWidth ? { ['--selectable-tile-min' as string]: `${minWidth}px` } : undefined}>
      <style>{CSS}</style>
      <Tooltip label={help}>
        <button type="button" data-selectable-tile="" data-tone={tone} aria-pressed={selected} onClick={onClick}>{children}</button>
      </Tooltip>
    </span>
  );
}

// A row of tiles that share its width. `grow` = how much of the parent row this group takes next to another group;
// `basis` = the width it needs before the next group wraps under it (it only wraps inside itself on a page narrower).
export function TileRow({ label, grow = 1, basis = 0, children }: { label?: string; grow?: number; basis?: number; children: ReactNode }) {
  return (
    <div role={label ? 'group' : undefined} aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--helix-spacing-s)', flex: `${grow} 0 ${basis}px`, maxWidth: '100%', minWidth: 0 }}>
      {children}
    </div>
  );
}
