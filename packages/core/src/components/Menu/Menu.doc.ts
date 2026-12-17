/** Machine-readable component documentation for the Helix Menu. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Menu',
  purpose: 'A Helix-styled, portaled popup listbox anchored to a trigger: the internal primitive Select uses instead of a native <select> dropdown.',
  contract: 'contracts/components/Menu.json',
  a11y: [
    '`role="listbox"` on the root, `role="option"` + `aria-selected` on each item: hand-rolled, see the Menu contract.',
    'Menu is deliberately non-focusable: the consumer\'s trigger owns real keyboard focus and drives selection via `aria-activedescendant`, matching how Select\'s own button trigger works.',
    'Portaled to `document.body` so it always renders above ancestor `overflow`/`z-index`: same reasoning Toast already established (the Toast contract).',
  ],
  variants: [],
  sizes: [],
  features: [
    'options: flat MenuOption[] or grouped MenuOptionGroup[] ({ label, options })',
    'labelEnd: optional per-option secondary text on the end edge (menu-item-label-end), muted, tabular figures',
    'value: selected value, drives aria-selected + the blue highlight',
    'activeValue: keyboard-highlighted value, drives the gray highlight (consumer owns the keyboard handling, e.g. Select)',
    'Positioning: always opens below the anchor, never flips above, horizontal clamp only, adapted from Tooltip\'s clamp (the Tooltip contract).',
    'Not exported as a top-level app-facing pattern yet: currently consumed only by Select internally, per the Menu contract.',
  ],
  examples: [
    {
      label: 'Internal usage (via Select)',
      code: `<Menu id="my-listbox" expanded={isExpanded} anchorRef={triggerRef} options={options} value={value} onSelect={setValue} />`,
    },
  ],
};
