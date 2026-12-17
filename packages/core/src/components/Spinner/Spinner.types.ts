import type * as React from 'react';
import type { IconSize } from '../Icon/Icon.types';

export type SpinnerSize = IconSize;

export interface SpinnerProps
  extends Omit<React.SVGAttributes<SVGSVGElement>, 'role' | 'aria-label' | 'aria-hidden'> {
  /** Rendered size in pixels, from Icon's size scale. Default: 16 */
  size?: SpinnerSize;
  /** What is loading, read by screen readers (role=status). Leave it out inside a control that already
   *  says it's busy (aria-busy): the spinner is then decorative. */
  label?: string;
  /** Additional className for the root svg. */
  className?: string;
}
