import * as React from 'react';
import { cn } from '../../lib/utils';
import type { StackProps } from './Stack.types';

/** A column or a row of children with a token gap between them. A native <div>, no role. */
const Stack = ({
  children,
  orientation = 'vertical',
  gap = 'm',
  align = 'stretch',
  wrap = false,
  className,
}: StackProps) => (
  <div
    data-helix-part="stack-root"
    data-orientation={orientation}
    data-gap={gap}
    data-align={align}
    data-wrap={wrap || undefined}
    className={cn(className)}
  >
    {children}
  </div>
);

Stack.displayName = 'Stack';

export { Stack };
