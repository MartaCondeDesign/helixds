/** Machine-readable component documentation for the Helix List. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'List',
  purpose: 'Shows a vertical list of related items edge to edge, one row each, with a label and optional description, icon or avatar, end text and actions.',
  contract: 'contracts/components/List.json',
  a11y: [
    'A native <ul> with one <li> per option: screen readers announce "list, N items" and each row\'s position, nothing hand-rolled.',
    'Rows are never focusable: focus goes only to the Buttons/IconButtons in a row\'s actions.',
    'The icon and the avatar are aria-hidden: the row\'s label already names it, so it is never read twice.',
  ],
  variants: [],
  sizes: [],
  features: [
    'options: one row per entry, { value, label, description?, icon?, avatar?, labelEnd?, actions? }',
    'avatar: a decorative Avatar (size m) at the start of the row; wins over icon',
    'labelEnd: short end text (a role, a date, a count); actions: Button, IconButton or Badge at the end',
    'label: the list\'s accessible name when no heading above it names it',
    'v1 scope: rows are not clickable or selectable',
  ],
  examples: [
    {
      label: 'Member list',
      code: `<List
  label="Members"
  options={[
    { value: 'ana', label: 'Ana García', description: 'ana@acme.com', avatar: {}, labelEnd: 'Admin',
      actions: <Button variant="secondary" size="s">Edit</Button> },
    { value: 'luis', label: 'Luis Martín', description: 'luis@acme.com', avatar: {}, labelEnd: 'Editor' },
  ]}
/>`,
    },
    {
      label: 'With icons',
      code: `<List options={[
  { value: 'report', label: 'Q3 report.pdf', description: '2.4 MB', icon: IconFileText },
  { value: 'logo', label: 'logo.svg', description: '12 KB', icon: IconPhoto },
]} />`,
    },
  ],
};
