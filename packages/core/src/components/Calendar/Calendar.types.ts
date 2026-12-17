import type * as React from 'react';

/** A span of days. `end` is null while the user has picked the first day and not the second yet. */
export interface DateRange {
  start: Date | null;
  end: Date | null;
}

/** What Calendar holds: one day, or a span when `range` is true. */
export type CalendarValue = Date | DateRange | null;

/** What Calendar's ref exposes: the pickers use it to put focus on the active day when they open. */
export interface CalendarHandle {
  /** Moves focus to the chosen day (or today, or `min`), showing its month. */
  focus: () => void;
}

export interface CalendarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  /** Accessible name of the calendar (the field it fills in, e.g. "Delivery date"). Required for a11y. */
  label: string;
  /** Picks a span (`{ start, end }`, two months shown) instead of one day. Default: false */
  range?: boolean;
  /** Controlled value: a Date, or a DateRange when `range` is true. null = nothing chosen. */
  value?: CalendarValue;
  /** Uncontrolled initial value. */
  defaultValue?: CalendarValue;
  /** Called when the user picks a day: a Date, or the DateRange so far when `range` is true. */
  onChange?: (value: Date | DateRange) => void;
  /** Earliest day that can be picked. Days before it are shown dimmed and can't be chosen. */
  min?: Date | undefined;
  /** Latest day that can be picked. Days after it are shown dimmed and can't be chosen. */
  max?: Date | undefined;
  /** Additional className for the root. */
  className?: string;
}
