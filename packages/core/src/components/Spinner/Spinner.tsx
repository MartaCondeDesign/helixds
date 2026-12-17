import * as React from 'react';
import { cn } from '../../lib/utils';
import { iconStrokeForSize } from '../Icon/iconStroke';
import type { SpinnerProps } from './Spinner.types';

/** The 8 rays of Helix's loading spinner, on Icon's 24×24 grid. */
const SPINNER_PATH =
  'M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83';

/**
 * One loading drawing for every component (Button, IconButton, Input…). Its line width follows the icon
 * stroke rule (ADR-014) and its color is currentColor, so it takes the icon color of the control it sits in.
 */
const Spinner = React.forwardRef<SVGSVGElement, SpinnerProps>(
  ({ size = 16, label, className, ...rest }, ref) => (
    <svg
      ref={ref}
      data-helix-part="spinner"
      data-size={size}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={iconStrokeForSize(size)}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(className)}
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      {...rest}
    >
      <path d={SPINNER_PATH} />
    </svg>
  ),
);

Spinner.displayName = 'Spinner';

export { Spinner };
