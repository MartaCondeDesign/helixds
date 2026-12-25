import * as React from 'react';
import { motion, MotionConfig } from 'motion/react';
import { cn } from '../../lib/utils';
import { Icon } from '../Icon';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import type { TabsProps } from './Tabs.types';

export function Tabs({ label, options, value, defaultValue, onChange, children, orientation = 'horizontal', className }: TabsProps) {
  // One id per instance: it scopes the tab/panel ids and the indicator's layoutId, so two Tabs on the
  // same page never share Motion's FLIP animation.
  const uid = `helix-tabs-${React.useId()}`;
  const layoutId = `${uid}-indicator`;
  const panelId = `${uid}-panel`;
  // The panel is a slot: no children, no tabpanel — Tabs is then only the tab row.
  const hasPanel = children !== undefined && children !== null && children !== false;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = React.useState(
    defaultValue ?? options.find(o => !o.disabled)?.value,
  );
  const current = isControlled ? value : internalValue;

  const tabRefs = React.useRef(new Map<string, HTMLButtonElement>());

  const select = (optionValue: string) => {
    if (optionValue === current) return;
    if (!isControlled) setInternalValue(optionValue);
    onChange?.(optionValue);
  };

  // APG tabs with automatic activation (the Tabs contract): the arrow keys move focus and select in one step.
  // Roving tabindex is hand-rolled — these are buttons, nothing native gives it for free.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, optionValue: string) => {
    const enabled = options.filter(o => !o.disabled);
    if (enabled.length === 0) return;
    const index = enabled.findIndex(o => o.value === optionValue);

    let nextIndex: number;
    // APG: a horizontal tablist moves with Left/Right, a vertical one with Up/Down.
    const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
    const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';
    if (e.key === nextKey) nextIndex = (index + 1) % enabled.length;
    else if (e.key === prevKey) nextIndex = (index - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = enabled.length - 1;
    else return;

    e.preventDefault();
    const next = enabled[nextIndex]!;
    select(next.value);
    tabRefs.current.get(next.value)?.focus();
  };

  // MotionConfig scoped locally — Motion doesn't honor prefers-reduced-motion on its own (ADR-002 › Motion).
  return (
    <MotionConfig reducedMotion="user">
      <div data-helix-part="tabs-root" data-orientation={orientation} className={cn(className)}>
        <div
          data-helix-part="tabs-list"
          role="tablist"
          aria-label={label}
          aria-orientation={orientation === 'vertical' ? 'vertical' : undefined}
        >
          {options.map(opt => {
            const isSelected = opt.value === current;
            return (
              <button
                key={opt.value}
                ref={el => {
                  if (el) tabRefs.current.set(opt.value, el);
                  else tabRefs.current.delete(opt.value);
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${opt.value}`}
                aria-selected={isSelected}
                aria-controls={hasPanel && isSelected ? panelId : undefined}
                tabIndex={isSelected ? 0 : -1}
                disabled={opt.disabled}
                data-helix-part="tabs-tab"
                onClick={() => select(opt.value)}
                onKeyDown={e => handleKeyDown(e, opt.value)}
              >
                {opt.icon && (
                  <span data-helix-part="tabs-tab-icon">
                    <Icon icon={opt.icon} size={16} />
                  </span>
                )}
                <span data-helix-part="tabs-tab-label">{opt.label}</span>
                {isSelected && (
                  <motion.span
                    data-helix-part="tabs-indicator"
                    layoutId={layoutId}
                    aria-hidden="true"
                    transition={SPRING_SNAPPY}
                  />
                )}
              </button>
            );
          })}
        </div>
        {/* One panel, the slot: it always belongs to the selected tab — the consumer swaps what's in it (the Tabs contract). */}
        {hasPanel && (
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={current !== undefined ? `${uid}-tab-${current}` : undefined}
            tabIndex={0}
            data-helix-part="tabs-panel"
          >
            {children}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

Tabs.displayName = 'Tabs';
