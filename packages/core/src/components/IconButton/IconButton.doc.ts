/** Machine-readable component documentation for the Helix IconButton. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name:     'IconButton',
  purpose:  'Triggers an action via a single icon, with no visible text label: a toolbar action, a row action, a close/dismiss control.',
  contract: 'contracts/components/IconButton.json',
  a11y: [
    '`label` is required: it is the only accessible name the button has, rendered as aria-label.',
    'Only use an icon universally recognizable on its own (trash, close, more/···, edit pencil). If the icon needs a tooltip to be understood, use Button with a visible text label instead.',
  ],

  variants: [
    { name: 'primary',   description: 'Filled brand background. Rare for an icon-only control: most icon actions are secondary.' },
    { name: 'secondary', description: 'Outlined, neutral.' },
    { name: 'ghost',     description: 'No background or border. Default: the common case for toolbar/row-action icons.' },
    { name: 'danger',    description: 'Filled red. Use only for irreversible destructive actions (e.g. delete).' },
  ],

  sizes: ['s', 'm', 'l'],

  features: [
    'forwardRef: accepts a ref to the underlying <button> element',
    "size: same height tokens/scale as Button: s=24px, m=32px (default), l=40px; width always equals height",
    'isLoading: shows spinner in place of the icon, disables interaction, sets aria-busy',
    'icon: a single required Tabler icon slot, sized relative to the button (s→16, m→18, l→20)',
    'onClick: canonical handler (React\'s own; onClick is an anti-synonym, ADR-004 › Naming)',
  ],

  examples: [
    {
      label: 'Default (ghost)',
      code: `<IconButton icon={IconTrash} label="Delete item" />`,
    },
    {
      label: 'Secondary, small',
      code: `<IconButton icon={IconX} label="Dismiss" variant="secondary" size="s" />`,
    },
    {
      label: 'Danger',
      code: `<IconButton icon={IconTrash} label="Delete account" variant="danger" />`,
    },
    {
      label: 'Loading state',
      code: `<IconButton icon={IconRefresh} label="Refresh" isLoading />`,
    },
  ],
};
