import * as React from 'react';
import { cn } from '../../lib/utils';
import type { PopoverPlacement, PopoverProps } from './Popover.types';

// Same gutter as Tooltip: "doesn't fit" means "would land inside this margin of the viewport" (the Tooltip contract).
const EDGE_GUTTER = 8;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function readOffset(el: HTMLElement): number {
  const value = parseFloat(getComputedStyle(el).getPropertyValue('--helix-popover-offset'));
  return Number.isFinite(value) ? value : 4;
}

/**
 * Flip + clamp, as Tooltip does (the Tooltip contract), but for a position: fixed panel in the top layer: the panel's
 * top/left are computed from the trigger's viewport rect. Recomputed on open, on resize and on any
 * ancestor scroll (capture phase) while open.
 */
function usePlacement(
  anchorRef: React.RefObject<HTMLElement | null>,
  contentRef: React.RefObject<HTMLDivElement | null>,
  requested: PopoverPlacement,
  expanded: boolean,
) {
  const [state, setState] = React.useState<{ placement: PopoverPlacement; top: number; left: number }>({
    placement: requested,
    top: 0,
    left: 0,
  });

  const recalculate = React.useCallback(() => {
    const trigger = anchorRef.current;
    const content = contentRef.current;
    if (!trigger || !content) return;
    const t = trigger.getBoundingClientRect();
    const c = content.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const offset = readOffset(content);

    let placement = requested;
    if (requested === 'top' || requested === 'bottom') {
      const fitsTop = t.top - c.height - offset - EDGE_GUTTER >= 0;
      const fitsBottom = t.bottom + c.height + offset + EDGE_GUTTER <= vh;
      if (requested === 'top' && !fitsTop && fitsBottom) placement = 'bottom';
      if (requested === 'bottom' && !fitsBottom && fitsTop) placement = 'top';
    } else {
      const fitsLeft = t.left - c.width - offset - EDGE_GUTTER >= 0;
      const fitsRight = t.right + c.width + offset + EDGE_GUTTER <= vw;
      if (requested === 'left' && !fitsLeft && fitsRight) placement = 'right';
      if (requested === 'right' && !fitsRight && fitsLeft) placement = 'left';
    }

    const clamp = (value: number, size: number, max: number) =>
      Math.min(Math.max(value, EDGE_GUTTER), Math.max(EDGE_GUTTER, max - size - EDGE_GUTTER));

    let top: number;
    let left: number;
    if (placement === 'top' || placement === 'bottom') {
      // Start-aligned with the trigger, clamped on the cross axis.
      left = clamp(t.left, c.width, vw);
      top = placement === 'bottom' ? t.bottom + offset : t.top - c.height - offset;
    } else {
      top = clamp(t.top, c.height, vh);
      left = placement === 'right' ? t.right + offset : t.left - c.width - offset;
    }
    setState({ placement, top, left });
  }, [requested, anchorRef, contentRef]);

  React.useLayoutEffect(() => {
    if (!expanded) return;
    recalculate();
    window.addEventListener('resize', recalculate);
    window.addEventListener('scroll', recalculate, true);
    return () => {
      window.removeEventListener('resize', recalculate);
      window.removeEventListener('scroll', recalculate, true);
    };
  }, [expanded, recalculate]);

  // Closed, the panel shows the requested side: flip only applies once it's measured open.
  return expanded ? state : { ...state, placement: requested };
}

/**
 * Internal options for the components built on Popover's panel (DatePicker, DateRangePicker). Not part of
 * Popover's public props (Popover.types.ts): Popover itself always anchors to its trigger, focuses the
 * panel's first control and shows its title.
 */
export interface PopoverBaseProps extends PopoverProps {
  /** Element the panel is placed against instead of the trigger (a whole field, not its calendar button). */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Element to focus when the user opens the panel, instead of its first focusable control. */
  initialFocus?: () => HTMLElement | null;
  /** Keeps the title as the panel's accessible name but hides it visually. */
  hideLabel?: boolean;
  /** Extra attributes for the panel (popover-content), such as a data-* hook for its width. */
  contentProps?: React.HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string>;
}

const SR_ONLY: React.CSSProperties = {
  position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap',
};

const PopoverBase = ({
  label,
  children,
  trigger,
  placement = 'bottom',
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  className,
  anchorRef,
  initialFocus,
  hideLabel = false,
  contentProps,
}: PopoverBaseProps) => {
  const uid = React.useId();
  const contentId = `helix-popover-${uid}`;
  const titleId = `${contentId}-title`;

  const rootRef = React.useRef<HTMLSpanElement>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  // Focus moves into the panel only when the user opened it — never for a panel open on mount.
  const focusOnOpen = React.useRef(false);

  const isControlled = expanded !== undefined;
  const [internal, setInternal] = React.useState(defaultExpanded);
  const open = isControlled ? expanded : internal;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setInternal(next);
      onExpandedChange?.(next);
    },
    [isControlled, onExpandedChange],
  );

  const position = usePlacement(anchorRef ?? triggerRef, contentRef, placement, open);

  // Native popover="manual": the browser puts it in the top layer (no z-index, no portal) — the Popover contract.
  // Light dismiss is "manual" on purpose: Escape has to return focus to the trigger, and an outside
  // click must not, so both are handled below rather than by popover="auto".
  React.useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || typeof el.showPopover !== 'function') return;
    const isOpen = el.matches(':popover-open');
    if (open && !isOpen) el.showPopover();
    if (!open && isOpen) el.hidePopover();
  }, [open]);

  React.useEffect(() => {
    if (!open || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    const first = initialFocus?.() ?? contentRef.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? contentRef.current)?.focus();
  }, [open]);

  // Outside pointerdown closes without moving focus — the user is already putting it somewhere else.
  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, setOpen]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    setOpen(false);
    triggerRef.current?.focus();
  };

  const triggerProps = trigger.props as { onClick?: (event: React.MouseEvent<HTMLElement>) => void };
  const triggerElement = React.cloneElement(trigger, {
    ref: (node: HTMLElement | null) => {
      triggerRef.current = node;
    },
    'aria-expanded': open,
    'aria-controls': contentId,
    'aria-haspopup': 'dialog',
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      triggerProps.onClick?.(event);
      if (event.defaultPrevented) return;
      if (!open) focusOnOpen.current = true;
      setOpen(!open);
    },
  } as React.HTMLAttributes<HTMLElement> & { ref: React.Ref<HTMLElement> });

  return (
    <span
      ref={rootRef}
      data-helix-part="popover-root"
      onKeyDown={handleKeyDown}
      className={cn(className)}
    >
      {triggerElement}
      <div
        {...contentProps}
        ref={contentRef}
        id={contentId}
        popover="manual"
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-helix-part="popover-content"
        data-placement={position.placement}
        data-expanded={open ? 'true' : 'false'}
        // Only the computed geometry is inline; every visual property stays in CSS.
        style={{ top: `${position.top}px`, left: `${position.left}px` }}
      >
        <p id={titleId} data-helix-part="popover-title" style={hideLabel ? SR_ONLY : undefined}>
          {label}
        </p>
        <div data-helix-part="popover-body">{children}</div>
      </div>
    </span>
  );
};

PopoverBase.displayName = 'PopoverBase';

const Popover = (props: PopoverProps) => <PopoverBase {...props} />;

Popover.displayName = 'Popover';

export { Popover, PopoverBase };
