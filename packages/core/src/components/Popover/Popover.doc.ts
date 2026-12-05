/** Machine-readable component documentation for the Helix Popover. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Popover',
  purpose: 'Shows a small, non-modal panel of rich content — a title, text and actions — anchored to the control that opened it, without blocking the rest of the page.',
  contract: 'contracts/components/Popover.json',
  a11y: [
    'The panel is a non-modal `role="dialog"` named by its visible title (`aria-labelledby`). The trigger gets `aria-expanded`, `aria-controls` and `aria-haspopup="dialog"` (the Popover contract).',
    'Opening it from the trigger moves focus to its first focusable element; Escape closes it and returns focus to the trigger. Focus is never trapped — Tab moves on to the rest of the page.',
    'A pointerdown outside closes it without moving focus.',
    'Native `popover="manual"`: the panel renders in the top layer, so no z-index or portal is needed.',
  ],
  variants: [],
  sizes: [],
  tokens: [
    { part: 'popover-content', label: 'Background', token: '--helix-popover-fill', kind: 'color', colorRole: 'background' },
    { part: 'popover-content', label: 'Text', token: '--helix-popover-text', kind: 'color', colorRole: 'text' },
    { part: 'popover-content', label: 'Border', token: '--helix-popover-border', kind: 'color', colorRole: 'border' },
    { part: 'popover-content', label: 'border width', token: '--helix-popover-borderWidth', kind: 'space' },
    { part: 'popover-content', label: 'radius', token: '--helix-popover-radius', kind: 'radius' },
    { part: 'popover-content', label: 'shadow', token: '--helix-popover-shadow', kind: 'shadow' },
    { part: 'popover-content', label: 'padding', token: '--helix-popover-padding', kind: 'space', padding: 'all' },
    { part: 'popover-content', label: 'gap (title → body)', token: '--helix-popover-gap', kind: 'space' },
    { part: 'popover-content', label: 'distance from the trigger', token: '--helix-popover-offset', kind: 'space' },
    { part: 'popover-title', label: 'title fontSize', token: '--helix-popover-titleFontSize', kind: 'typography' },
    { part: 'popover-title', label: 'title fontWeight', token: '--helix-popover-titleFontWeight', kind: 'typography' },
    { part: 'popover-body', label: 'body fontSize', token: '--helix-popover-fontSize', kind: 'typography' },
    { part: 'popover-body', label: 'body fontWeight', token: '--helix-popover-fontWeight', kind: 'typography' },
    { part: 'popover-content', label: 'max-width', value: '320px' },
  ],
  features: [
    'label — required, the visible title and the dialog\'s accessible name',
    'children — the content: text and any actions',
    'trigger — the Button/IconButton that toggles it',
    'placement — top/bottom/left/right, flips and clamps to the viewport (the Tooltip contract)',
    'expanded / defaultExpanded / onExpandedChange — controlled or uncontrolled',
  ],
  examples: [
    {
      label: 'Default',
      code: `<Popover label="Share link" trigger={<Button variant="secondary">Share</Button>}>Anyone with the link can view this report.</Popover>`,
    },
    {
      label: 'Controlled',
      code: `<Popover label="Share link" trigger={<Button>Share</Button>} expanded={open} onExpandedChange={setOpen}>…</Popover>`,
    },
  ],
};
