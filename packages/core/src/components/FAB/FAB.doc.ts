/** Machine-readable component documentation for the Helix FAB. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name:     'FAB',
  purpose:  'A single, prominent floating action reachable from anywhere in the current view: optionally expanding into 1-3 closely related actions via a speed-dial.',
  contract: 'contracts/components/FAB.json',
  a11y: [
    '`label` is required: it is the only accessible name the trigger has, rendered as aria-label.',
    'aria-expanded is set on the trigger whenever `options` is provided, reflecting the speed-dial state.',
    'Escape collapses an expanded speed-dial; so does a press outside the FAB.',
    'Never the only way to reach an action: it is a shortcut, not the sole path (see contract neverUseFor).',
  ],

  variants: [],

  sizes: ['m'],

  features: [
    'forwardRef: accepts a ref to the trigger <button>',
    'Speed-dial expand/collapse: actions fade/scale/slide in and out via Motion springs (ADR-002 › Motion); see .ai/maps/patterns/motion-effects.md',
    'expanded/defaultExpanded/onExpandedChange: controlled or uncontrolled speed-dial state',
    'Escape and outside-press both collapse an expanded speed-dial',
    'The trigger icon rotates 45° while expanded: a plain "+" reads as a close affordance',
    'icon: a single required Tabler icon slot, rendered via Icon at 20px',
  ],

  examples: [
    {
      label: 'Plain FAB, no speed-dial',
      code: `<FAB icon={IconPlus} label="Add" onClick={() => {}} />`,
    },
    {
      label: 'Speed-dial with 2 actions',
      code: `<FAB
  icon={IconPlus}
  label="Add"
  options={[
    { icon: IconUserPlus, label: 'Add member', onClick: () => {} },
    { icon: IconDownload, label: 'Export', onClick: () => {} },
  ]}
/>`,
    },
  ],
};
