/** Machine-readable component documentation for the Helix Tooltip. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Tooltip',
  purpose: 'Reveals a short, non-interactive text label for whatever it wraps, on hover or keyboard focus: identifies an ambiguous control without adding permanent visible text.',
  contract: 'contracts/components/Tooltip.json',
  a11y: [
    'role="tooltip" on the content, referenced from the trigger via aria-describedby: the trigger element must accept and forward that attribute to its own DOM node.',
    'Shown on :hover AND :focus-within, so keyboard users get it too, not just mouse hover.',
    'Escape dismisses the tooltip while the trigger is focused.',
    'Never put interactive content (links, buttons) inside the tooltip: use Popover/Menu instead.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label: the tooltip text (short, plain text only)',
    'placement: top/bottom/left/right, a preference: auto-flips to the opposite side (and clamps sideways) if that would clip the viewport (see the Tooltip contract)',
    'expanded: forces the content visible or hidden regardless of hover/focus, for a controlled/always-shown case',
  ],
  examples: [
    { label: 'Basic', code: `<Tooltip label="Delete"><IconButton icon={IconTrash} label="Delete" /></Tooltip>` },
    { label: 'Placement', code: `<Tooltip label="Ana García" placement="bottom"><Avatar label="Ana García" /></Tooltip>` },
  ],
};
