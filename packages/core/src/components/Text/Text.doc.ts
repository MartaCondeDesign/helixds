/** Machine-readable component documentation for the Helix Text. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Text',
  purpose: "Shows a title or a paragraph that no other component holds, in one of Helix's text styles.",
  contract: 'contracts/components/Text.json',
  a11y: [
    'The element is the as prop: h1 to h6 are headings with their level, p and span add no role.',
    'The heading level follows the page outline, never the size (WCAG 1.3.1): pick the size with variant.',
    'Every color is a semantic text color that meets AA contrast on the page background, light and dark (WCAG 1.4.3).',
  ],
  variants: [
    { name: 'display-6xl-bold', description: 'textStyle.display.6xl.bold' },
    { name: 'display-5xl-bold', description: 'textStyle.display.5xl.bold' },
    { name: 'heading-4xl-bold', description: 'textStyle.heading.4xl.bold' },
    { name: 'heading-3xl-bold', description: 'textStyle.heading.3xl.bold' },
    { name: 'heading-2xl-bold', description: 'textStyle.heading.2xl.bold' },
    { name: 'heading-xl-bold', description: 'textStyle.heading.xl.bold' },
    { name: 'heading-l-bold', description: 'textStyle.heading.l.bold' },
    { name: 'heading-m-bold', description: 'textStyle.heading.m.bold' },
    { name: 'body-l-regular', description: 'textStyle.body.l.regular' },
    { name: 'body-l-medium', description: 'textStyle.body.l.medium' },
    { name: 'body-m-regular', description: 'textStyle.body.m.regular' },
    { name: 'body-m-medium', description: 'textStyle.body.m.medium' },
    { name: 'body-m-semibold', description: 'textStyle.body.m.semibold' },
    { name: 'body-s-regular', description: 'textStyle.body.s.regular' },
    { name: 'body-s-medium', description: 'textStyle.body.s.medium' },
    { name: 'caption-regular', description: 'textStyle.caption.regular' },
    { name: 'caption-semibold', description: 'textStyle.caption.semibold' },
    { name: 'label-uppercase', description: 'textStyle.label.uppercase' },
    { name: 'code-regular', description: 'textStyle.code.regular' },
  ],
  sizes: [],
  features: [
    'as: h1 to h6, p or span, default p',
    'color: neutral, neutral-light, primary, danger, success, warning, info, disabled or inverse, default neutral',
    'No margin: the space around the text comes from Stack',
  ],
  examples: [
    { label: 'Form heading', code: `<Text as="h1" variant="heading-xl-bold">Create your account</Text>` },
    { label: 'Secondary text', code: `<Text color="neutral-light">We will send a code to your email.</Text>` },
  ],
};
