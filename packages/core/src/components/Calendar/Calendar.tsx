import * as React from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { cn } from '../../lib/utils';
import { IconButton } from '../IconButton';
import type { CalendarHandle, CalendarProps, CalendarValue, DateRange } from './Calendar.types';
import {
  addDays,
  addMonths,
  compareDays,
  firstDayOfWeek,
  formatLongDate,
  formatMonthTitle,
  isOutOfBounds,
  isSameDay,
  startOfDay,
  startOfMonth,
  toIsoDate,
} from './dateUtils';

const isRange = (value: CalendarValue | undefined): value is DateRange =>
  !!value && !(value instanceof Date);

/** The day focus lands on when the calendar opens: the chosen one, else today, kept inside min/max. */
function initialFocusDate(value: CalendarValue | undefined, min?: Date, max?: Date): Date {
  const chosen = isRange(value) ? value.start : value;
  let date = startOfDay(chosen ?? new Date());
  if (min && compareDays(date, min) < 0) date = startOfDay(min);
  if (max && compareDays(date, max) > 0) date = startOfDay(max);
  return date;
}

/** The weeks of a month as rows of 7, null for the cells before day 1 and after the last day. */
function monthWeeks(month: Date, weekStart: number): (Date | null)[][] {
  const first = startOfMonth(month);
  const lead = (first.getDay() - weekStart + 7) % 7;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(new Date(first.getFullYear(), first.getMonth(), d));
  while (cells.length % 7) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const Calendar = React.forwardRef<CalendarHandle, CalendarProps>(
  ({ label, range = false, value, defaultValue = null, onChange, min, max, className, ...props }, ref) => {
    const uid = React.useId();
    const rootRef = React.useRef<HTMLDivElement>(null);
    const isControlled = value !== undefined;
    const [internal, setInternal] = React.useState<CalendarValue>(defaultValue);
    const current = isControlled ? value : internal;

    const [focused, setFocused] = React.useState(() => initialFocusDate(current, min, max));
    const [visible, setVisible] = React.useState(() => startOfMonth(focused));
    const [hovered, setHovered] = React.useState<Date | null>(null);
    const [focusTick, setFocusTick] = React.useState(0);
    const weekStart = React.useMemo(firstDayOfWeek, []);
    const monthCount = range ? 2 : 1;
    const months = Array.from({ length: monthCount }, (_, i) => addMonths(visible, i));

    // Brings a day into view (and makes it the tab stop) without moving the visible months more than needed.
    const reveal = React.useCallback(
      (date: Date) => {
        setFocused(date);
        setVisible(prev => {
          const lastShown = addMonths(prev, monthCount - 1);
          if (compareDays(date, prev) < 0) return startOfMonth(date);
          if (compareDays(date, addMonths(lastShown, 1)) >= 0) return startOfMonth(addMonths(date, -(monthCount - 1)));
          return prev;
        });
      },
      [monthCount],
    );

    // A controlled value that changes from outside (the field was typed in) shows its month.
    const anchor = isRange(current) ? current.start : current;
    const anchorKey = anchor ? toIsoDate(anchor) : '';
    React.useEffect(() => {
      if (anchor) reveal(startOfDay(anchor));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [anchorKey]);

    React.useImperativeHandle(ref, () => ({
      focus: () => {
        reveal(initialFocusDate(current, min, max));
        setFocusTick(tick => tick + 1);
      },
    }));

    // Keyboard moves (and focus()) put real DOM focus on the new tab stop once it's rendered.
    React.useEffect(() => {
      if (!focusTick) return;
      rootRef.current?.querySelector<HTMLElement>(`[data-date="${toIsoDate(focused)}"]`)?.focus();
      // Only on a keyboard move or focus(): the month buttons change `visible` and must keep their own focus.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusTick]);

    const moveFocus = (date: Date) => {
      reveal(date);
      setFocusTick(tick => tick + 1);
      if (range) setHovered(date);
    };

    const select = (date: Date) => {
      if (isOutOfBounds(date, min, max)) return;
      let next: Date | DateRange = date;
      if (range) {
        const span = isRange(current) ? current : { start: null, end: null };
        // First click (or a new span after a finished one, or a day before the start): a new start.
        next = !span.start || span.end || compareDays(date, span.start) < 0
          ? { start: date, end: null }
          : { start: span.start, end: date };
      }
      if (!isControlled) setInternal(next);
      setFocused(date);
      onChange?.(next);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
      const dayOfWeek = (focused.getDay() - weekStart + 7) % 7;
      const moves: Record<string, () => Date> = {
        ArrowLeft: () => addDays(focused, -1),
        ArrowRight: () => addDays(focused, 1),
        ArrowUp: () => addDays(focused, -7),
        ArrowDown: () => addDays(focused, 7),
        Home: () => addDays(focused, -dayOfWeek),
        End: () => addDays(focused, 6 - dayOfWeek),
        PageUp: () => addMonths(focused, event.shiftKey ? -12 : -1),
        PageDown: () => addMonths(focused, event.shiftKey ? 12 : 1),
      };
      const move = moves[event.key];
      if (move) {
        event.preventDefault();
        moveFocus(move());
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select(focused);
      }
    };

    // What the cells draw: the chosen day, or the span (with the hover preview before the second click).
    const span = isRange(current) ? current : null;
    const spanEnd = span?.start && !span.end && hovered && compareDays(hovered, span.start) > 0 ? hovered : span?.end ?? null;
    const inSpan = (date: Date) =>
      !!span?.start && !!spanEnd && compareDays(date, span.start) >= 0 && compareDays(date, spanEnd) <= 0;

    const prevDisabled = !!min && compareDays(addDays(visible, -1), min) < 0;
    const nextDisabled = !!max && compareDays(addMonths(visible, monthCount), max) > 0;
    const today = startOfDay(new Date());
    // The grid's one tab stop: the focused day when its month is shown, else day 1 of the first month shown.
    const focusShown = months.some(m => m.getMonth() === focused.getMonth() && m.getFullYear() === focused.getFullYear());
    const tabStop = toIsoDate(focusShown ? focused : visible);

    const weekdays = Array.from({ length: 7 }, (_, i) => {
      // 2026-11-01 is a Sunday: day 0 of Date.getDay().
      const day = new Date(2026, 10, 1 + ((weekStart + i) % 7));
      return {
        short: new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(day),
        long: new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(day),
      };
    });

    return (
      <div
        ref={rootRef}
        role="group"
        aria-label={label}
        data-helix-part="calendar-root"
        data-range={range ? 'true' : undefined}
        className={cn(className)}
        {...props}
      >
        <div data-helix-part="calendar-header">
          <IconButton
            icon={IconChevronLeft}
            label="Previous month"
            variant="ghost"
            size="m"
            disabled={prevDisabled}
            onClick={() => setVisible(prev => addMonths(prev, -1))}
          />
          <div data-helix-part="calendar-titles" aria-live="polite">
            {months.map((month, index) => (
              <p key={index} id={`${uid}-title-${index}`} data-helix-part="calendar-title">
                {formatMonthTitle(month)}
              </p>
            ))}
          </div>
          <IconButton
            icon={IconChevronRight}
            label="Next month"
            variant="ghost"
            size="m"
            disabled={nextDisabled}
            onClick={() => setVisible(prev => addMonths(prev, 1))}
          />
        </div>

        <div data-helix-part="calendar-months" onPointerLeave={() => setHovered(null)}>
          {months.map((month, index) => {
            return (
              <table
                key={index}
                role="grid"
                aria-labelledby={`${uid}-title-${index}`}
                data-helix-part="calendar-grid"
                onKeyDown={handleKeyDown}
              >
                <thead>
                  <tr>
                    {weekdays.map(day => (
                      <th key={day.long} scope="col" abbr={day.long} data-helix-part="calendar-weekday">
                        {day.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthWeeks(month, weekStart).map((week, w) => (
                    <tr key={w}>
                      {week.map((date, d) => {
                        if (!date) return <td key={d} data-helix-part="calendar-empty" />;
                        const disabled = isOutOfBounds(date, min, max);
                        const selected = span
                          ? isSameDay(date, span.start) || isSameDay(date, span.end) || inSpan(date)
                          : isSameDay(date, current as Date | null);
                        const isEdge = span ? isSameDay(date, span.start) || isSameDay(date, spanEnd) : selected;
                        return (
                          <td
                            key={d}
                            data-helix-part="calendar-day"
                            data-date={toIsoDate(date)}
                            tabIndex={toIsoDate(date) === tabStop ? 0 : -1}
                            aria-label={formatLongDate(date)}
                            aria-selected={selected ? 'true' : 'false'}
                            aria-disabled={disabled ? 'true' : undefined}
                            aria-current={isSameDay(date, today) ? 'date' : undefined}
                            data-selected={isEdge ? 'true' : undefined}
                            data-in-range={span && inSpan(date) && !isEdge ? 'true' : undefined}
                            data-range-start={span && isSameDay(date, span.start) && spanEnd ? 'true' : undefined}
                            data-range-end={span && spanEnd && isSameDay(date, spanEnd) ? 'true' : undefined}
                            data-disabled={disabled ? 'true' : undefined}
                            // The span is drawn as a band per week row: each row's band ends rounded, like a chosen day.
                            data-row-start={span && inSpan(date) && (d === 0 || date.getDate() === 1) ? 'true' : undefined}
                            data-row-end={span && inSpan(date) && (d === 6 || isSameDay(addDays(date, 1), startOfMonth(addMonths(date, 1)))) ? 'true' : undefined}
                            // Where the band reaches a neighbour that is also in the span, it overlaps it slightly, so no
                            // hairline shows between two days when the calendar is scaled (zoom, a transform).
                            data-span-next={span && inSpan(date) && !isEdge && d < 6 && inSpan(addDays(date, 1)) && addDays(date, 1).getMonth() === date.getMonth() ? 'true' : undefined}
                            data-span-below={span && inSpan(date) && !isEdge && inSpan(addDays(date, 7)) && addDays(date, 7).getMonth() === date.getMonth() ? 'true' : undefined}
                            data-span-after-start={span && inSpan(date) && !isEdge && d > 0 && isSameDay(addDays(date, -1), span.start) ? 'true' : undefined}
                            data-span-below-start={span && inSpan(date) && !isEdge && isSameDay(addDays(date, -7), span.start) && addDays(date, -7).getMonth() === date.getMonth() ? 'true' : undefined}
                            onClick={() => select(date)}
                            onFocus={() => setFocused(date)}
                            onPointerEnter={range ? () => setHovered(date) : undefined}
                          >
                            {span && inSpan(date) && !isEdge && <span data-span-band aria-hidden="true" />}
                            {date.getDate()}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })}
        </div>
      </div>
    );
  },
);

Calendar.displayName = 'Calendar';

export { Calendar };
