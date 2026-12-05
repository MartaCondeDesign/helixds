/** Machine-readable component documentation for the Helix Combobox. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Combobox',
  purpose: 'Lets users find and choose a single value from a long list by typing to filter it.',
  contract: 'contracts/components/Combobox.json',
  a11y: [
    'The `label` prop is required. `placeholder` is a hint, never the value.',
    'The field is a real `<input role="combobox" aria-autocomplete="list">`; the list is Helix\'s `Menu` (see Menu's and Combobox's contracts). Real DOM focus stays on the input and `aria-activedescendant` points at the highlighted option.',
    'Keyboard: typing filters and opens, Arrow Up/Down move, Enter picks, Escape and Tab close and put the chosen label back — see the contract\'s keyboardNav.',
  ],
  variants: [],
  sizes: [],
  tokens: [
    { part: 'combobox-input', label: 'Default fill', token: '--helix-select-fill-default', kind: 'color' },
    { part: 'combobox-input', label: 'Default border', token: '--helix-select-border-default', kind: 'color' },
    { part: 'combobox-input', label: 'Hover border', token: '--helix-select-border-hover', kind: 'color', state: 'hover' },
    { part: 'combobox-input', label: 'Focus border', token: '--helix-select-border-focus', kind: 'color' },
    { part: 'combobox-input', label: 'Invalid border', token: '--helix-select-border-invalid', kind: 'color' },
    { part: 'combobox-input', label: 'Disabled fill', token: '--helix-select-fill-disabled', kind: 'color', state: 'disabled' },
    { part: 'combobox-input', label: 'Value text', token: '--helix-select-text-value', kind: 'color' },
    { part: 'combobox-input', label: 'Placeholder text', token: '--helix-select-text-placeholder', kind: 'color' },
    { part: 'combobox-icon', label: 'Icon', token: '--helix-select-icon-default', kind: 'color' },
    { part: 'combobox-root', label: 'gap', token: '--helix-select-gap', kind: 'space', axis: 'vertical', meta: '8px, label↔field and field↔description/error — form-field-spacing pattern' },
    { part: 'combobox-input', label: 'field.height', token: '--helix-select-height', kind: 'space', meta: 'One fixed size (semantic.size.m, 32px), Select\'s — no size prop' },
    { part: 'combobox-icon', label: 'padding.start', token: '--helix-primitive-spacing-75', kind: 'space', axis: 'horizontal', meta: 'Search icon to the field\'s start edge' },
    { part: 'combobox-input', label: 'radius', token: '--helix-select-radius', kind: 'radius' },
  ],
  features: [
    'Select\'s field with a real <input>: type to filter, the list opens below (Helix Menu, never a native datalist)',
    'A search icon always marks the field as searchable',
    'Opening from a chosen value shows every option; the filter starts once the user types',
    'A disabled "No results" row when nothing matches',
    'Leaving the field never keeps half-typed text — the chosen label comes back',
    'One fixed size (32px) and Select\'s tokens, so it reads as the same field',
  ],
  examples: [
    { label: 'Default', code: `<Combobox label="Country" placeholder="Search a country…" options={countries} />` },
    { label: 'Controlled', code: `<Combobox label="Component" options={components} value={name} onChange={setName} />` },
    { label: 'Invalid', code: `<Combobox label="Country" options={countries} invalid errorMessage="Pick a country from the list" />` },
  ],
};
