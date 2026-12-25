/** Machine-readable component documentation for the Helix FileInput. */

import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'FileInput',
  purpose: 'Lets users pick one or more files from their device, or drop them on the field, to attach or upload them.',
  contract: 'contracts/components/FileInput.json',
  a11y: [
    'The `label` prop is required. Use `hideLabel` only when a visible label would be redundant.',
    'The native file input is the one focusable element: Enter or Space opens the picker.',
    'Say the accepted types and the size limit in `description`: the browser only shows `accept` inside the picker.',
    'Pair `invalid` with `errorMessage` so screen readers get a clear validation message.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label / hideLabel: accessible label support',
    'One size, m: no size prop, like Input, Select, MultiSelect and Textarea',
    'accept / multiple: the native attributes, passed straight through',
    'Drop a file on the field to choose it (native, no extra code)',
    'buttonLabel / placeholder: the button text and the empty text',
    'invalid / errorMessage: validation state and helper copy',
    'fullWidth: expands to container width',
  ],
  examples: [
    { label: 'Default', code: `<FileInput label="Attachment" />` },
    { label: 'Accepted types', code: `<FileInput label="CV" accept=".pdf" description="PDF, up to 5 MB" />` },
    { label: 'Several files', code: `<FileInput label="Photos" accept="image/*" multiple />` },
    { label: 'Invalid', code: `<FileInput label="CV" invalid errorMessage="The file is larger than 5 MB" />` },
  ],
};
