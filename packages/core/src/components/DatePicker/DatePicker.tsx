import * as React from 'react';
import { IconCalendar } from '@tabler/icons-react';
import { cn } from '../../lib/utils';
import { Calendar } from '../Calendar';
import type { CalendarHandle } from '../Calendar/Calendar.types';
import { fieldPlaceholder, toIsoDate } from '../Calendar/dateUtils';
import { IconButton } from '../IconButton';
import { PopoverBase } from '../Popover/Popover';
import type { DatePickerProps } from './DatePicker.types';
import { useDateField } from './useDateField';

const SR_ONLY: React.CSSProperties = {
  position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap',
};

const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  (
    {
      label,
      hideLabel = false,
      value,
      defaultValue = null,
      onChange,
      min,
      max,
      invalid = false,
      required = false,
      disabled = false,
      description,
      errorMessage,
      fullWidth = false,
      placeholder,
      id,
      name,
      className,
      ...props
    },
    ref,
  ) => {
    const uid = React.useId();
    const inputId = id ?? `helix-date-picker-${uid}`;
    const descId = description && !invalid ? `${inputId}-desc` : undefined;
    const errorId = invalid && errorMessage ? `${inputId}-error` : undefined;
    const describedBy = [descId, errorId].filter(Boolean).join(' ') || undefined;

    const isControlled = value !== undefined;
    const [internal, setInternal] = React.useState<Date | null>(defaultValue);
    const date = isControlled ? value : internal;
    const [open, setOpen] = React.useState(false);

    const wrapperRef = React.useRef<HTMLDivElement>(null);
    const calendarRef = React.useRef<CalendarHandle>(null);

    const commit = (next: Date | null) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
    };
    const field = useDateField(date, commit, min, max);

    const calendarButton = () => wrapperRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]');

    return (
      <div
        data-helix-part="date-picker-root"
        data-full-width={fullWidth ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
        className={cn(className)}
      >
        <label data-helix-part="date-picker-label" htmlFor={inputId} style={hideLabel ? SR_ONLY : undefined}>
          {label}
          {required && <span data-helix-part="date-picker-required" aria-hidden="true">*</span>}
        </label>

        <div
          ref={wrapperRef}
          data-helix-part="date-picker-wrapper"
          data-invalid={invalid ? 'true' : undefined}
          data-disabled={disabled ? 'true' : undefined}
          data-expanded={open ? 'true' : undefined}
        >
          <input
            ref={ref}
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            data-helix-part="date-picker-input"
            placeholder={placeholder ?? fieldPlaceholder()}
            disabled={disabled}
            required={required}
            aria-invalid={invalid ? 'true' : undefined}
            aria-required={required ? 'true' : undefined}
            aria-describedby={describedBy}
            {...props}
            {...field.inputProps}
            onKeyDown={event => {
              field.inputProps.onKeyDown(event);
              // Alt+Arrow Down opens the calendar, as on a native date field.
              if (event.key === 'ArrowDown' && event.altKey && !open) {
                event.preventDefault();
                calendarButton()?.click();
              }
            }}
          />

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
            contentProps={{ 'data-picker-popover': 'single' }}
            trigger={
              <IconButton icon={IconCalendar} label={`Choose ${label}`} variant="ghost" size="s" disabled={disabled} />
            }
          >
            {/* Mounted only while open: a closed panel holds no tab stops (the days, the month buttons). */}
            {open && (
              <Calendar
                ref={calendarRef}
                label={label}
                value={date}
                min={min}
                max={max}
                onChange={next => {
                  commit(next as Date);
                  setOpen(false);
                  calendarButton()?.focus();
                }}
              />
            )}
          </PopoverBase>
        </div>

        {name && <input type="hidden" name={name} value={toIsoDate(date)} />}

        {description && !invalid && (
          <p id={descId} data-helix-part="date-picker-description">
            {description}
          </p>
        )}

        {invalid && errorMessage && (
          <p id={errorId} data-helix-part="date-picker-error" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    );
  },
);

DatePicker.displayName = 'DatePicker';

export { DatePicker };
