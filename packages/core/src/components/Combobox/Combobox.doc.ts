/** Machine-readable component documentation for the Helix Combobox. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Combobox',
  purpose: 'Lets users find and choose a single value from a long list by typing to filter it.',
  contract: 'contracts/components/Combobox.json',
  a11y: [
    'The `label` prop is required. `placeholder` is a hint, never the value.',
    'The field is a real `<input role="combobox" aria-autocomplete="list">`; the list is Helix\'s `Menu` (see the Menu and Combobox contracts). Real DOM focus stays on the input and `aria-activedescendant` points at the highlighted option.',
    'Keyboard: typing filters and opens, Arrow Up/Down move, Enter picks, Escape and Tab close and put the chosen label back, see the contract\'s keyboardNav.',
  ],
  variants: [],
  sizes: [],
  features: [
    'Select\'s field with a real <input>: type to filter, the list opens below (Helix Menu, never a native datalist)',
    'A search icon always marks the field as searchable',
    'Opening from a chosen value shows every option; the filter starts once the user types',
    'A disabled "No results" row when nothing matches',
    'Leaving the field never keeps half-typed text: the chosen label comes back',
    'One fixed size (32px) and Select\'s tokens, so it reads as the same field',
  ],
  examples: [
    { label: 'Default', code: `<Combobox label="Country" placeholder="Search a country…" options={countries} />` },
    { label: 'Controlled', code: `<Combobox label="Component" options={components} value={name} onChange={setName} />` },
    { label: 'Invalid', code: `<Combobox label="Country" options={countries} invalid errorMessage="Pick a country from the list" />` },
  ],
};
