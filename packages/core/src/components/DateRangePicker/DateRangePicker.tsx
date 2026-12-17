import * as React from 'react';
import { IconArrowRight, IconCalendar } from '@tabler/icons-react';
import { cn } from '../../lib/utils';
import { Calendar } from '../Calendar';
import type { CalendarHandle, DateRange } from '../Calendar/Calendar.types';
import { compareDays, fieldPlaceholder, toIsoDate } from '../Calendar/dateUtils';
import { useDateField } from '../DatePicker/useDateField';
import { Icon } from '../Icon';
import { IconButton } from '../IconButton';
import { PopoverBase } from '../Popover/Popover';
import type { DateRangePickerProps } from './DateRangePicker.types';

const SR_ONLY: React.CSSProperties = {
  position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap',
};

const EMPTY: DateRange = { start: null, end: null };

const DateRangePicker = React.forwardRef<HTMLDivElement, DateRangePickerProps>(
  (
    {
      label,
      hideLabel = false,
      value,
      defaultValue = EMPTY,
      onChange,
      min,
      max,
      invalid = false,
      disabled = false,
      required = false,
      description,
      errorMessage,
      fullWidth = false,
      name,
      id,
      className,
      ...props
    },
    ref,
  ) => {
    const uid = React.useId();
    const baseId = id ?? `helix-date-range-picker-${uid}`;
    const labelId = `${baseId}-label`;
    const descId = description && !invalid ? `${baseId}-desc` : undefined;
    const errorId = invalid && errorMessage ? `${baseId}-error` : undefined;
    const describedBy = [descId, errorId].filter(Boolean).join(' ') || undefined;

    const isControlled = value !== undefined;
    const [internal, setInternal] = React.useState<DateRange>(defaultValue);
    const span = isControlled ? value : internal;
    const [open, setOpen] = React.useState(false);

    const wrapperRef = React.useRef<HTMLDivElement>(null);
    const calendarRef = React.useRef<CalendarHandle>(null);

    const commit = (next: DateRange) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
    };
    // A typed end before the start (or a start after the end) leaves only the day just typed.
    const start = useDateField(span.start, date =>
      commit({ start: date, end: date && span.end && compareDays(span.end, date) < 0 ? null : span.end }), min, max);
    const end = useDateField(span.end, date =>
      commit({ start: date && span.start && compareDays(date, span.start) < 0 ? null : span.start, end: date }), min, max);

    const calendarButton = () => wrapperRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]');
    const placeholder = fieldPlaceholder();

    const inputProps = (part: 'start' | 'end', field: typeof start) => ({
      id: part === 'start' ? baseId : `${baseId}-end`,
      type: 'text',
      inputMode: 'numeric' as const,
      autoComplete: 'off',
      'data-helix-part': `date-range-picker-${part}`,
      placeholder,
      disabled,
      required,
      'aria-labelledby': `${labelId} ${baseId}-${part}-name`,
      'aria-invalid': invalid ? ('true' as const) : undefined,
      'aria-required': required ? ('true' as const) : undefined,
      'aria-describedby': describedBy,
      ...field.inputProps,
      onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
        field.inputProps.onKeyDown(event);
        if (event.key === 'ArrowDown' && event.altKey && !open) {
          event.preventDefault();
          calendarButton()?.click();
        }
      },
    });

    return (
      <div
        ref={ref}
        data-helix-part="date-range-picker-root"
        data-full-width={fullWidth ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
        className={cn(className)}
        {...props}
      >
        <label
          id={labelId}
          data-helix-part="date-range-picker-label"
          htmlFor={baseId}
          style={hideLabel ? SR_ONLY : undefined}
        >
          {label}
          {required && <span data-helix-part="date-range-picker-required" aria-hidden="true">*</span>}
        </label>
        <span id={`${baseId}-start-name`} hidden>start date</span>
        <span id={`${baseId}-end-name`} hidden>end date</span>

        <div
          ref={wrapperRef}
          data-helix-part="date-range-picker-wrapper"
          data-invalid={invalid ? 'true' : undefined}
          data-disabled={disabled ? 'true' : undefined}
          data-expanded={open ? 'true' : undefined}
        >
          <input {...inputProps('start', start)} />
          <span data-helix-part="date-range-picker-separator">
            <Icon icon={IconArrowRight} size={16} />
          </span>
          <input {...inputProps('end', end)} />

          <PopoverBase
            label={`Choose ${label}`}
            hideLabel
            anchorRef={wrapperRef}
            expanded={open}
            onExpandedChange={setOpen}
            initialFocus={() => {
              calendarRef.current?.focus();
              return wrapperRef.current?.ownerDocument.activeElement as HTMLElement | null;
            }}
            contentProps={{ 'data-picker-popover': 'range' }}
            trigger={
              <IconButton icon={IconCalendar} label={`Choose ${label}`} variant="ghost" size="s" disabled={disabled} />
            }
          >
            {/* Mounted only while open: a closed panel holds no tab stops (the days, the month buttons). */}
            {open && (
              <Calendar
                ref={calendarRef}
                label={label}
                range
                value={span}
                min={min}
                max={max}
                onChange={next => {
                  const picked = next as DateRange;
                  commit(picked);
                  // The span is done once its second day is picked.
                  if (picked.end) {
                    setOpen(false);
                    calendarButton()?.focus();
                  }
                }}
              />
            )}
          </PopoverBase>
        </div>

        {name && <input type="hidden" name={`${name}-start`} value={toIsoDate(span.start)} />}
        {name && <input type="hidden" name={`${name}-end`} value={toIsoDate(span.end)} />}

        {description && !invalid && (
          <p id={descId} data-helix-part="date-range-picker-description">
            {description}
          </p>
        )}

        {invalid && errorMessage && (
          <p id={errorId} data-helix-part="date-range-picker-error" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    );
  },
);

DateRangePicker.displayName = 'DateRangePicker';

export { DateRangePicker };
