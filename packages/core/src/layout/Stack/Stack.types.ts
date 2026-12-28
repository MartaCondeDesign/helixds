import type * as React from 'react';

/** The semantic spacing scale: 3xs 2px, 2xs 4px, xs 8px, s 12px, m 16px, l 24px, xl 32px. */
export type StackGap = '3xs' | '2xs' | 'xs' | 's' | 'm' | 'l' | 'xl';

export interface StackProps {
  /** The elements to lay out, in order. */
  children: React.ReactNode;
  /** vertical stacks the children in a column, horizontal places them in a row. Default: vertical */
  orientation?: 'vertical' | 'horizontal';
  /** The space between children, from the semantic spacing scale: 2xs (4px) for a group of buttons or chips, m (16px) between form fields. Default: m */
  gap?: StackGap;
  /** How the children line up across the stack. Default: stretch */
  align?: 'start' | 'center' | 'end' | 'stretch';
  /** Lets a horizontal stack wrap onto the next line (a row of chips). Default: false */
  wrap?: boolean;
  /** Additional className for the root. */
  className?: string;
}
