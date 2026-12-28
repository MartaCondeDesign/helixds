import * as React from 'react';
import { cn } from '../../lib/utils';
import type { TextProps } from './Text.types';

/** A loose title or paragraph in one of Helix's text styles. The element (as) is apart from the size (variant). */
const Text = ({ children, variant = 'body-m-regular', as: Element = 'p', color = 'neutral', className }: TextProps) => (
  <Element data-helix-part="text-root" data-variant={variant} data-color={color} className={cn(className)}>
    {children}
  </Element>
);

Text.displayName = 'Text';

export { Text };
