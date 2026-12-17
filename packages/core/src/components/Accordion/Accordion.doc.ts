/** Machine-readable component documentation for the Helix Accordion. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Accordion',
  purpose: 'A single collapsible disclosure: a header that expands/collapses a panel of content.',
  contract: 'contracts/components/Accordion.json',
  a11y: [
    'Built on native <details>/<summary>: open/closed state, keyboard support (Enter/Space), and the implicit disclosure semantics all come from the element itself, no hand-rolled ARIA.',
    'The chevron is aria-hidden: the open/closed state is already exposed by <details>, not by the icon.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label: the header text',
    'expanded / defaultExpanded / onExpandedChange: controlled or uncontrolled, same pattern as Switch',
    'disabled: prevents toggling',
  ],
  examples: [
    { label: 'Basic', code: `<Accordion label="Shipping details">Ships in 3-5 business days.</Accordion>` },
    { label: 'Controlled', code: `<Accordion label="Advanced" expanded={isExpanded} onExpandedChange={setIsExpanded}>...</Accordion>` },
  ],
};
