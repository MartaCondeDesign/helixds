/** Canonical shape for every component's machine-readable documentation (`*.doc.ts`). */
export interface ComponentDoc {
  name: string;
  purpose: string;
  contract: string;
  a11y: string[];
  variants: { name: string; description: string }[];
  sizes: string[];
  features: string[];
  examples: { label: string; code: string }[];
}

/**
 * One row of a component's Tokens panel. Lives in its contract (`contracts/components/{Name}.json` →
 * `tokens`), never in the `.doc.ts`: the contract is the one place that says which tokens a component uses.
 */
export interface ComponentTokenRow {
  part: string;
  label: string;
  token?: string;
  value?: string;
  kind?: 'color' | 'typography' | 'space' | 'radius' | 'shadow' | 'animation' | 'style' | 'other';
  colorRole?: 'background' | 'text' | 'border' | 'icon' | 'asset';
  padding?: 'all' | 'top' | 'right' | 'bottom' | 'left' | string;
  paddingSides?: ('top' | 'end' | 'bottom' | 'start')[];
  relationship?: string;
  variant?: string;
  size?: string;
  state?: 'hover' | 'press' | 'disabled' | 'focus';
  axis?: 'horizontal' | 'vertical';
  meta?: string;
  /** Where the value is applied: css (default) or js (set by the component's code). */
  source?: 'css' | 'js';
}
