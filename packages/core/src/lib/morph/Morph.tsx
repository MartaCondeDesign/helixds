import * as React from 'react';
import { flushSync } from 'react-dom';
import { cn } from '../utils';
import { runMorph } from './morphEngine';

export interface MorphProps {
  /** Shows `expandedView` when true, `collapsedView` when false. Changing it morphs one into the other. */
  expanded: boolean;
  /** What shows while collapsed, such as a Button. */
  collapsedView: React.ReactNode;
  /** What shows while expanded, such as an Input or a Card. */
  expandedView: React.ReactNode;
  className?: string;
}

const FOCUSABLE = 'input, textarea, select, button, [href], [tabindex]:not([tabindex="-1"])';

/**
 * Morph (container transform): one view reshapes into the other. The box travels, parts of the same
 * kind (icon with icon, text with text, by `data-helix-part`) travel with it, and what has no pair
 * fades. Opening takes `semantic.duration.morph`, closing `semantic.duration.slower`, both on
 * `semantic.easing.emphasized`. With reduced motion it swaps at once.
 *
 * Focus moves with the morph: if it was inside the view that leaves, it goes to the first focusable
 * element of the view that arrives.
 */
export function Morph({ expanded, collapsedView, expandedView, className }: MorphProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const collapsedRef = React.useRef<HTMLDivElement>(null);
  const expandedRef = React.useRef<HTMLDivElement>(null);
  const [shown, setShown] = React.useState(expanded);
  const shownRef = React.useRef(shown);
  shownRef.current = shown;

  React.useLayoutEffect(() => {
    // Nothing to morph: first render, or a reverse request before the last morph settled (jumps back).
    if (shownRef.current === expanded) return;
    const root = rootRef.current;
    const from = expanded ? collapsedRef.current : expandedRef.current;
    const to = expanded ? expandedRef.current : collapsedRef.current;
    if (!root || !from || !to) return;
    const hadFocus = from.contains(document.activeElement);
    const focusArrived = () => {
      if (hadFocus) to.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(expanded);
      requestAnimationFrame(focusArrived);
      return;
    }
    const run = runMorph(root, from, to, expanded ? 'expand' : 'collapse');
    let stopped = false;
    run.done.then(() => {
      if (stopped) return;
      // Show the new view for real first, then take the layers away: no frame without either.
      flushSync(() => setShown(expanded));
      run.cleanup();
      focusArrived();
    });
    return () => {
      stopped = true;
      run.cleanup();
    };
  }, [expanded]);

  return (
    <div ref={rootRef} data-helix-part="morph" data-expanded={shown} className={cn(className)}>
      <div ref={collapsedRef} data-helix-part="morph-collapsed" data-active={!shown} inert={shown} aria-hidden={shown || undefined}>
        {collapsedView}
      </div>
      <div ref={expandedRef} data-helix-part="morph-expanded" data-active={shown} inert={!shown} aria-hidden={!shown || undefined}>
        {expandedView}
      </div>
    </div>
  );
}
