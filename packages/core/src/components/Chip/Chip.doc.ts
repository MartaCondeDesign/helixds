/** Machine-readable component documentation for the Helix Chip. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Chip',
  purpose: 'Represents a compact selectable label for filters, categories, or short choices.',
  contract: 'contracts/components/Chip.json',
  a11y: [
    'Use `onClick` for selection and `onDismiss` for removal; they are separate actions.',
    'Keep the label concise and descriptive. The dismiss control must remain reachable with the keyboard.',
  ],

  variants: [
    { name: 'neutral', description: 'Default neutral chip for generic filters and tags.' },
    { name: 'info', description: 'Blue semantic chip for informational categories.' },
    { name: 'success', description: 'Green semantic chip for positive or active states.' },
    { name: 'warning', description: 'Orange semantic chip for caution or pending states.' },
    { name: 'danger', description: 'Red semantic chip for destructive or error-related states.' },
  ],

  sizes: ['s', 'm'],

  features: [
    'forwardRef: accepts a ref to the underlying <button> element',
    'size: horizontal density preset (documented exception to the global scale)',
    'dismissible: optional close button for removable chips',
    'icon / iconEnd: optional icon slots with aria-hidden',
    'onClick: canonical handler (React\'s own; onClick is an anti-synonym, ADR-004 › Naming)',
    'onDismiss: close button handler; fires after a Motion fade+scale exit finishes (ADR-002 › Motion), not on click itself, so the consumer removes it from their list exactly as it goes invisible: see .ai/maps/patterns/motion-effects.md',
    'disabled: native button disabled state',
  ],

  examples: [
    {
      label: 'Neutral',
      code: `<Chip label="All" />`,
    },
    {
      label: 'With icon',
      code: `<Chip label="Filters" icon={IconFilter} />`,
    },
    {
      label: 'Dismissible',
      code: `<Chip label="Recent" dismissible onDismiss={() => {}} />`,
    },
    {
      label: 'Success',
      code: `<Chip variant="success" label="Approved" />`,
    },
  ],
};
