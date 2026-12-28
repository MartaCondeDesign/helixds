import type * as React from 'react';

/** A Helix text style, named like its token (textStyle.heading.xl.bold → heading-xl-bold) and its Figma text style. */
export type TextVariant =
  | 'display-6xl-bold'
  | 'display-5xl-bold'
  | 'heading-4xl-bold'
  | 'heading-3xl-bold'
  | 'heading-2xl-bold'
  | 'heading-xl-bold'
  | 'heading-l-bold'
  | 'heading-m-bold'
  | 'body-l-regular'
  | 'body-l-medium'
  | 'body-m-regular'
  | 'body-m-medium'
  | 'body-m-semibold'
  | 'body-s-regular'
  | 'body-s-medium'
  | 'caption-regular'
  | 'caption-semibold'
  | 'label-uppercase'
  | 'code-regular';

/** A text color from semantic.color.text.*. */
export type TextColor = 'neutral' | 'neutral-light' | 'primary' | 'danger' | 'success' | 'warning' | 'info' | 'disabled' | 'inverse';

export interface TextProps {
  /** The text. */
  children: React.ReactNode;
  /** The text style: heading-xl-bold 24px (a page's H1), heading-l-bold 18px (a section's H2), body-m-regular 14px (the base text), caption-regular 12px. Default: body-m-regular */
  variant?: TextVariant;
  /** The HTML element. A heading level follows the page outline, never the size. Default: p */
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span';
  /** The text color: neutral for body text, neutral-light for secondary text, danger, success, warning, info for status, inverse on a dark fill. Default: neutral */
  color?: TextColor;
  /** Additional className for the root. */
  className?: string;
}
