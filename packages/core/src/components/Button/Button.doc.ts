/** Machine-readable component documentation for the Helix Button. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name:     'Button',
  purpose:  'Triggers an action or navigates to a destination when pressed.',
  contract: 'contracts/components/Button.json',
  a11y: [
    'Use `onClick` for actions. For navigation, use a real `<a>` styled separately: Button always renders a `<button>`.',
    'Keep the label descriptive; icon-only buttons need an accessible name.',
  ],

  variants: [
    { name: 'primary',   description: 'Filled brand background. Use for the main CTA in a view.' },
    { name: 'secondary', description: 'Outlined, neutral. Use for secondary actions alongside a primary.' },
    { name: 'ghost',     description: 'No background or border. Use inside toolbars and dense UI.' },
    { name: 'danger',    description: 'Filled red. Use only for irreversible destructive actions.' },
  ],

  sizes: ['s', 'm', 'l'],

  features: [
    'forwardRef: accepts a ref to the underlying <button> element',
    "size: s=24px, m=32px (default, use unless there's a specific reason to deviate), l=40px",
    'isLoading: shows spinner, disables interaction, sets aria-busy',
    'icon / iconEnd: Tabler icon slots with aria-hidden',
    'fullWidth: stretches to container width',
    'onClick: canonical handler (React\'s own; onClick is an anti-synonym, ADR-004 › Naming)',
  ],

  examples: [
    {
      label: 'Primary',
      code: `<Button>Save changes</Button>`,
    },
    {
      label: 'With leading icon',
      code: `<Button icon={IconPlus}>New item</Button>`,
    },
    {
      label: 'With trailing icon',
      code: `<Button iconEnd={IconArrowRight}>Continue</Button>`,
    },
    {
      label: 'Loading state',
      code: `<Button isLoading>Saving…</Button>`,
    },
    {
      label: 'Danger',
      code: `<Button variant="danger">Delete account</Button>`,
    },
  ],
};
