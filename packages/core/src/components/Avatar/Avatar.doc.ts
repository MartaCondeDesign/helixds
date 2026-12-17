/** Machine-readable component documentation for the Helix Avatar. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Avatar',
  purpose: 'Represents a person or entity as a small circular image or initials indicator.',
  contract: 'contracts/components/Avatar.json',
  a11y: [
    'label is required: it drives both the initials fallback and the accessible name.',
    'Falls back to initials automatically if the image fails to load (broken URL, offline).',
  ],
  variants: [],
  sizes: ['s', 'm', 'l'],
  features: [
    'src: renders an image, falling back to initials on load error',
    'label: always required, source of truth for initials and accessible name',
  ],
  examples: [
    { label: 'Initials', code: `<Avatar label="Ana García" />` },
    { label: 'Image', code: `<Avatar label="Ana García" src="/ana.jpg" />` },
    { label: 'Current user', code: `<Avatar label="Marta Conde" />` },
  ],
};
