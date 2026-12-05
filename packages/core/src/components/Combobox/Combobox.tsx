import * as React from 'react';
import { IconChevronDown, IconSearch } from '@tabler/icons-react';
import { cn } from '../../lib/utils';
import { Icon } from '../Icon';
import { Menu, optionId } from '../Menu';
import type { MenuOption } from '../Menu';
import type { ComboboxProps } from './Combobox.types';

let idCounter = 0;

/** The one row Menu shows when nothing matches — disabled, so it can't be picked (the Combobox contract). */
const NO_RESULTS = '__helix-combobox-no-results__';

const matches = (label: string, query: string) => label.toLowerCase().includes(query.trim().toLowerCase());

/**
 * Select's field with a real <input> as the trigger: typing filters Menu's listbox (see Combobox's and the Menu contracts).
 * Real DOM focus stays on the input; aria-activedescendant points at the highlighted option.
 */
export function Combobox({
  label,
  options,
  value,
  defaultValue,
  onChange,
  placeholder,
  description,
  errorMessage,
  invalid = false,
  disabled = false,
  required = false,
  fullWidth = false,
  hideLabel = false,
  id: idProp,
  name,
  className,
}: ComboboxProps) {
  const uid    = React.useRef(`helix-combobox-${++idCounter}`).current;
  const id     = idProp ?? uid;
  const menuId = `${id}-menu`;
  const descId = description && !invalid ? `${id}-desc` : undefined;
  const errId  = invalid && errorMessage ? `${id}-err`  : undefined;
  const describedby = [descId, errId].filter(Boolean).join(' ') || undefined;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const current = isControlled ? value : internalValue;
  const labelOf = React.useCallback((v: string | undefined) => options.find(o => o.value === v)?.label ?? '', [options]);

  const [query, setQuery] = React.useState(() => labelOf(current));
  // The filter applies only once the user types — opening from a chosen value shows every option.
  const [typed, setTyped] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [activeValue, setActiveValue] = React.useState<string | undefined>();
  const inputRef = React.useRef<HTMLInputElement>(null);
  // Set while a pointer presses inside the list: Safari doesn't focus a pressed button, so the field's blur has no
  // relatedTarget to tell it the press is on an option — this does.
  const pressingMenu = React.useRef(false);

  // A controlled value changed from outside — show its label (unless the user is mid-typing).
  React.useEffect(() => { if (!typed) setQuery(labelOf(current)); }, [current, labelOf, typed]);

  const filtered = React.useMemo(() => (typed && query.trim() ? options.filter(o => matches(o.label, query)) : options), [options, query, typed]);
  const enabled = filtered.filter(o => !o.disabled);
  const menuOptions: MenuOption[] = filtered.length ? filtered : [{ value: NO_RESULTS, label: 'No results', disabled: true }];

  const restore = () => { setQuery(labelOf(current)); setTyped(false); };

  const openMenu = () => {
    if (disabled) return;
    const selected = options.find(o => o.value === current && !o.disabled)?.value;
    setActiveValue(selected ?? enabled[0]?.value);
    setOpen(true);
  };

  const closeMenu = () => { setOpen(false); restore(); };

  const commit = (next: string) => {
    pressingMenu.current = false;
    if (next === NO_RESULTS) return;
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
    setQuery(labelOf(next));
    setTyped(false);
    setOpen(false);
    inputRef.current?.focus();
  };

  const moveActive = (dir: 1 | -1) => {
    if (!enabled.length) return;
    const i = enabled.findIndex(o => o.value === activeValue);
    const next = i === -1 ? (dir === 1 ? 0 : enabled.length - 1) : (i + dir + enabled.length) % enabled.length;
    setActiveValue(enabled[next]!.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        open ? moveActive(1) : openMenu();
        break;
      case 'ArrowUp':
        e.preventDefault();
        open ? moveActive(-1) : openMenu();
        break;
      case 'Enter':
        if (open && activeValue) { e.preventDefault(); commit(activeValue); }
        break;
      case 'Escape':
        if (open) { e.preventDefault(); closeMenu(); }
        break;
      case 'Tab':
        // Close first, then let focus move on as usual (no preventDefault).
        if (open) closeMenu();
        break;
      default:
        break;
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setQuery(q);
    setTyped(true);
    setActiveValue(options.find(o => !o.disabled && matches(o.label, q))?.value);
    setOpen(true);
  };

  // Click-outside — closes when a pointer lands outside both the field and the portaled menu.
  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (inputRef.current?.parentElement?.contains(target)) return;
      if (document.getElementById(menuId)?.contains(target)) { pressingMenu.current = true; return; }
      setOpen(false);
      setQuery(labelOf(current));
      setTyped(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open, menuId, labelOf, current]);

  return (
    <div
      data-helix-part="combobox-root"
      {...(fullWidth ? { 'data-full-width': '' } : {})}
      {...(disabled  ? { 'data-disabled':   '' } : {})}
      {...(invalid   ? { 'data-invalid':    '' } : {})}
      className={cn(className)}
    >
      <label
        data-helix-part="combobox-label"
        htmlFor={id}
        style={hideLabel ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' } : undefined}
      >
        {label}
        {required && <span data-helix-part="combobox-required" aria-hidden="true"> *</span>}
      </label>

      <div
        data-helix-part="combobox-wrapper"
        {...(disabled ? { 'data-disabled': '' } : {})}
        {...(invalid  ? { 'data-invalid':  '' } : {})}
      >
        <span data-helix-part="combobox-icon" aria-hidden="true">
          <Icon icon={IconSearch} size={16} />
        </span>

        <input
          ref={inputRef}
          id={id}
          type="text"
          data-helix-part="combobox-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          // Only while open: Menu isn't in the DOM when closed, and an id reference to a missing element is invalid ARIA.
          aria-controls={open ? menuId : undefined}
          aria-activedescendant={open && activeValue ? optionId(menuId, activeValue) : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedby}
          aria-required={required || undefined}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={placeholder}
          value={query}
          onFocus={e => e.currentTarget.select()}
          // Focus leaving the field closes the list and puts the chosen label back — unless it went into the list
          // itself (a pointer pressing an option), which picks it.
          onBlur={e => {
            if (pressingMenu.current) { pressingMenu.current = false; return; }
            if (open && !document.getElementById(menuId)?.contains(e.relatedTarget as Node | null)) closeMenu();
          }}
          onClick={() => (open ? closeMenu() : openMenu())}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />

        <span data-helix-part="combobox-chevron" aria-hidden="true">
          <Icon icon={IconChevronDown} size={16} />
        </span>

        <Menu
          id={menuId}
          expanded={open}
          anchorRef={inputRef}
          options={menuOptions}
          onSelect={commit}
          {...(current !== undefined ? { value: current } : {})}
          {...(activeValue !== undefined ? { activeValue } : {})}
        />

        {/* Form participation, same as Select: a real (not hidden) input so `required` blocks submit while empty;
            invisible, untabbable, and it hands focus to the field when the browser reports the error. */}
        {(name || required) && (
          <input
            data-helix-part="combobox-native"
            type="text"
            tabIndex={-1}
            aria-hidden="true"
            name={name}
            value={current ?? ''}
            required={required}
            disabled={disabled}
            onChange={() => {}}
            onFocus={() => inputRef.current?.focus()}
          />
        )}
      </div>

      {description && !invalid && (
        <span id={descId} data-helix-part="combobox-description">
          {description}
        </span>
      )}
      {invalid && errorMessage && (
        <span id={errId} data-helix-part="combobox-error" role="alert">
          {errorMessage}
        </span>
      )}
    </div>
  );
}

Combobox.displayName = 'Combobox';
