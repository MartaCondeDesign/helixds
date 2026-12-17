/** Machine-readable component documentation for the Helix Popover. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Popover',
  purpose: 'Shows a small, non-modal panel of rich content (a title, text and actions) anchored to the control that opened it, without blocking the rest of the page.',
  contract: 'contracts/components/Popover.json',
  a11y: [
    'The panel is a non-modal `role="dialog"` named by its visible title (`aria-labelledby`). The trigger gets `aria-expanded`, `aria-controls` and `aria-haspopup="dialog"` (the Popover contract).',
    'Opening it from the trigger moves focus to its first focusable element; Escape closes it and returns focus to the trigger. Focus is never trapped: Tab moves on to the rest of the page.',
    'A pointerdown outside closes it without moving focus.',
    'Native `popover="manual"`: the panel renders in the top layer, so no z-index or portal is needed.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label: required, the visible title and the dialog\'s accessible name',
    'children: the content: text and any actions',
    'trigger: the Button/IconButton that toggles it',
    'placement: top/bottom/left/right, flips and clamps to the viewport (the Tooltip contract)',
    'expanded / defaultExpanded / onExpandedChange: controlled or uncontrolled',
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
