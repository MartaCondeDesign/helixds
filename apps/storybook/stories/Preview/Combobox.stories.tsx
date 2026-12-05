// [CUSTOM] reason: preview of a Combobox Helix doesn't have yet — its field is the native <input> the component will wrap
import type { Meta, StoryObj } from '@storybook/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type * as React from 'react';
import { IconChevronDown, IconSearch } from '@tabler/icons-react';
import { Icon, Menu } from '@helixds/react';
import type { MenuOption } from '@helixds/react';
import { StoryHeader } from '../_shared/StoryHeader';
import manifest from '../../../../contracts/manifest.json';

/**
 * PREVIEW — not a Helix component yet (ds-preview-before-ship). A Combobox prototype built from Select's own parts
 * (select-root/label/wrapper/trigger/chevron, --helix-select-* tokens) and Helix's Menu, so what's approved here is
 * what ships. Once signed off it becomes packages/core/src/components/Combobox (ADR + contract first) and this file goes.
 */

const COMPONENTS: MenuOption[] = (manifest as { components: { name: string }[] }).components.map(c => ({ value: c.name, label: c.name }));
const NO_RESULTS = '__no-results__';

type PreviewProps = {
  label: string;
  placeholder: string;
  showSearchIcon: boolean;
  disabled: boolean;
  invalid: boolean;
  errorMessage: string;
  description: string;
};

function ComboboxPreview({ label, placeholder, showSearchIcon, disabled, invalid, errorMessage, description }: PreviewProps) {
  const id = 'combobox-preview';
  const menuId = `${id}-menu`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState<string | undefined>('Button');
  const [query, setQuery] = useState('Button');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | undefined>();
  const [typed, setTyped] = useState(false);

  // Filters only once the user has typed — opening the list from a chosen value shows every option.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return typed && q ? COMPONENTS.filter(o => o.label.toLowerCase().includes(q)) : COMPONENTS;
  }, [query, typed]);
  const options: MenuOption[] = filtered.length ? filtered : [{ value: NO_RESULTS, label: 'No results', disabled: true }];

  const restore = () => { setQuery(value ?? ''); setTyped(false); };
  const openMenu = (initial?: string) => { if (disabled) return; setActive(initial ?? value ?? filtered[0]?.value); setOpen(true); };
  const close = () => { setOpen(false); };
  const commit = (next: string) => {
    if (next === NO_RESULTS) return;
    setValue(next); setQuery(next); setTyped(false); setOpen(false);
    inputRef.current?.focus();
  };
  const move = (dir: 1 | -1) => {
    if (!filtered.length) return;
    const i = filtered.findIndex(o => o.value === active);
    setActive(filtered[i === -1 ? (dir === 1 ? 0 : filtered.length - 1) : (i + dir + filtered.length) % filtered.length]!.value);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); open ? move(1) : openMenu(); break;
      case 'ArrowUp': e.preventDefault(); open ? move(-1) : openMenu(); break;
      case 'Enter': if (open && active) { e.preventDefault(); commit(active); } break;
      case 'Escape':
        if (open) { e.preventDefault(); close(); restore(); }
        break;
      case 'Tab': if (open) { close(); restore(); } break;
      default: break;
    }
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (inputRef.current?.parentElement?.contains(t) || document.getElementById(menuId)?.contains(t)) return;
      close(); restore();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  });

  return (
    <div data-helix-part="select-root" {...(disabled ? { 'data-disabled': '' } : {})} {...(invalid ? { 'data-invalid': '' } : {})}>
      <label data-helix-part="select-label" htmlFor={id}>{label}</label>
      <div data-helix-part="select-wrapper" {...(disabled ? { 'data-disabled': '' } : {})} {...(invalid ? { 'data-invalid': '' } : {})}>
        {showSearchIcon && (
          <span aria-hidden="true" style={{ position: 'absolute', left: 'var(--helix-primitive-spacing-75)', top: '50%', transform: 'translateY(-50%)', display: 'flex', color: 'var(--helix-select-icon-default)', pointerEvents: 'none' }}>
            <Icon icon={IconSearch} size={16} />
          </span>
        )}
        <input
          ref={inputRef}
          id={id}
          data-helix-part="select-trigger"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-activedescendant={open && active && active !== NO_RESULTS ? `${menuId}-option-${active}` : undefined}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={query}
          style={{ cursor: 'text', ...(showSearchIcon ? { paddingLeft: 'calc(var(--helix-primitive-spacing-75) + var(--helix-spacing-m) + var(--helix-spacing-xs))' } : {}) }}
          onFocus={e => e.currentTarget.select()}
          onClick={() => (open ? close() : openMenu())}
          onChange={e => { setQuery(e.target.value); setTyped(true); const q = e.target.value.trim().toLowerCase(); setActive(COMPONENTS.find(o => o.label.toLowerCase().includes(q))?.value); setOpen(true); }}
          onKeyDown={onKeyDown}
        />
        <span data-helix-part="select-chevron" aria-hidden="true" style={open ? { transform: 'translateY(-50%) scaleY(-1)' } : undefined}>
          <Icon icon={IconChevronDown} size={16} />
        </span>
        <Menu id={menuId} expanded={open} anchorRef={inputRef} options={options} onSelect={commit} {...(value ? { value } : {})} {...(active ? { activeValue: active } : {})} />
      </div>
      {description && !invalid && <span data-helix-part="select-description">{description}</span>}
      {invalid && errorMessage && <span data-helix-part="select-error" role="alert">{errorMessage}</span>}
    </div>
  );
}

const meta: Meta<PreviewProps> = {
  title: 'Preview/Combobox',
  component: ComboboxPreview,
  parameters: { layout: 'padded' },
  args: {
    label: 'Component',
    placeholder: 'Search a component…',
    showSearchIcon: true,
    disabled: false,
    invalid: false,
    errorMessage: 'Pick a component from the list.',
    description: '',
  },
};
export default meta;

export const Default: StoryObj<PreviewProps> = {
  render: args => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)', minHeight: 480 }}>
      <StoryHeader
        title="Combobox — preview"
        description="Not a Helix component yet. Type to filter, Arrow keys to move, Enter to pick, Escape to close. The list always opens below the field (Helix Menu). Pending sign-off: the look, the search icon, and the 'No results' row."
      />
      <ComboboxPreview {...args} />
    </div>
  ),
};
