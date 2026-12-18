import * as React from 'react';
import { cn } from '../../lib/utils';
import { iconStrokeForSize } from '../Icon/iconStroke';
import type { SpinnerProps } from './Spinner.types';

/** Helix's loading spinner: a three-quarter arc of a 9px-radius circle, on Icon's 24×24 grid (owner's choice 2026-12-17). */
const SPINNER_PATH = 'M12 3a9 9 0 1 0 9 9';

/**
 * One loading drawing for every component (Button, IconButton, Input…). Its line width follows the icon
 * stroke rule (ADR-002 › Icons) and its color is currentColor, so it takes the icon color of the control it sits in.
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
