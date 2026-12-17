/** Machine-readable component documentation for the Helix MultiSelect. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'MultiSelect',
  purpose: 'Lets users choose several values from a predefined list, shown as removable chips inside the field.',
  contract: 'contracts/components/MultiSelect.json',
  a11y: [
    'The `label` prop is required. The combobox button owns focus and announces the selection ("2 selected: …").',
    'Same select-only combobox model as Select (the Menu contract), with the Menu listbox in `multiple` mode (`aria-multiselectable`): the MultiSelect contract.',
    'Enter/Space toggle the highlighted option and keep the menu open; Backspace (menu closed) removes the last chip; each chip\'s × is focusable and removes that value.',
  ],
  variants: [],
  sizes: [],
  features: [
    'Select\'s field: same tokens, 32px minimum height, chevron, label/description/error and form participation',
    'Selected values as dismissible Chips (size s, 24px) inside the field, 4px from its outer edge; the field grows downward when they wrap',
    'Menu in multiple mode: picking an option toggles it without closing the menu',
    'Backspace removes the last chip; each chip\'s × removes its value',
  ],
  examples: [
    { label: 'Default', code: `<MultiSelect label="Skills" options={options} placeholder="Choose skills…" />` },
    { label: 'Controlled', code: `<MultiSelect label="Skills" options={options} value={skills} onChange={setSkills} />` },
    { label: 'Invalid', code: `<MultiSelect label="Skills" options={options} invalid errorMessage="Pick at least one" />` },
  ],
};
