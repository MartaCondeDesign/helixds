/** Machine-readable component documentation for the Helix Select. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Select',
  purpose: 'Lets users choose a single value from a predefined list.',
  contract: 'contracts/components/Select.json',
  a11y: [
    'The `label` prop is required. Use `placeholder` as a prompt, not as the selected value.',
    'The trigger is a real `<button>`, not a native `<select>`: the dropdown is Helix\'s own `Menu` primitive (the Menu contract), keeping real DOM focus on the button and driving the popup via `aria-haspopup`/`aria-expanded`/`aria-controls`/`aria-activedescendant`.',
    'Keyboard nav (Arrow Up/Down, Home/End, Enter/Space, Escape) is hand-rolled on the trigger, not native: see the contract\'s own keyboardNav list.',
  ],
  variants: [],
  sizes: [],
  features: [
    'Button trigger + Helix-styled Menu popup (the Menu contract): no native OS dropdown chrome, matches Helix\'s own visual language',
    'One fixed size, deliberately: no size prop. 32px (semantic.size.m), the same height Menu items and Input/Textarea\'s own default use, so nothing needs picking.',
    'fullWidth: stretches to container width',
    'labelEnd on an option: short secondary text (a value, count or percentage) on the end edge of that option in the list; the trigger shows only the label',
    'className: set a fixed width so the trigger never visibly resizes as a shorter/longer option is selected (it truncates with an ellipsis instead of growing)',
    'placeholder option: optional prompt before selection',
    'option groups: supports grouped option sets',
    'Chevron flips on open, same treatment as Accordion (.ai/maps/patterns/expand-collapse-chevron.md): now real, driven by the trigger\'s own aria-expanded',
  ],
  examples: [
    { label: 'Default', code: `<Select label="Status" options={options} />` },
    { label: 'With placeholder', code: `<Select label="Country" placeholder="Choose a country" options={options} />` },
    { label: 'Invalid', code: `<Select label="Role" invalid errorMessage="Pick a role" options={options} />` },
  ],
};
