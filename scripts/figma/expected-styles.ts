/**
 * Expected Figma colors AND layout, from code — `pnpm figma:expected <Name>` (Storybook must be running).
 *
 * Renders the component in Storybook for every Figma variant listed in its spec below, puts it into each
 * interaction state for real (hover = pointer over it, press = pointer down, focus = keyboard focus,
 * disabled/invalid = props), in light AND dark theme, and records the computed colors of each part.
 * Writes .ai/figma-expected/{Name}.json — the EXPECTED input of scripts/figma/audit-component.js, which
 * compares those colors against the Figma variants (the parity check). Nothing here is hand-typed color:
 * if Figma disagrees with this file, Figma is wrong (CLAUDE.md › Governance).
 *
 * Layout (light theme, default state, per variant without its state): the root's height, padding, gap and
 * radius, every icon part's size, and every text part's font size / line height / weight / family — each with
 * the value AND the token it comes from, read from the real CSS cascade (Chrome DevTools Protocol), so the
 * audit can check Figma is bound to the RIGHT variable / Text Style, not just to some variable with the
 * same number (scripts/figma/token-chain.ts).
 *
 * A spec maps Figma variant axes to Storybook args + a state, and Figma layer names to DOM parts:
 *   parts: { '<figma layer>': { part: '<data-helix-part>', fill?: true, stroke?: true, text?: true } }
 * `(root)` is the variant component itself.
 */
import fs from 'fs';
import path from 'path';
import { chromium, type CDPSession, type Page } from 'playwright';
import { figmaTarget, tokenChain } from './token-chain.ts';
import { setComponent, delegateOf } from './prop-rule.ts';

export type State = 'default' | 'hover' | 'press' | 'focus' | 'disabled' | 'invalid' | 'loading' | 'open' | 'checked' | 'indeterminate';
export type PartSpec = { part: string; fill?: boolean; stroke?: boolean; text?: boolean; placeholder?: boolean; svg?: boolean }; // svg: size is the icon inside the slot, not the padded slot
export type ImageCombo = { props: Record<string, string>; args: Record<string, unknown>; rows: { axis: string; names: string[] } };
export type Spec = {
  story: string;                              // a story rendering exactly one instance from its args
  axes: Record<string, string[]>;             // Figma variant axes (besides state) -> values
  states: State[];                            // the `state` axis values, in order
  args: (v: Record<string, string>, state: State) => Record<string, string | boolean>;
  parts: Record<string, PartSpec>;
  target: string;                             // the data-helix-part that receives hover/press/focus
  scope?: (v: Record<string, string>) => string; // when the story renders several instances: CSS selector of the one to measure
  storyFor?: Partial<Record<State, string>>;       // a different story for a state whose prop the main story won't take from the URL
  focusTarget?: string;                            // data-helix-part that takes keyboard focus, when it isn't `target` (e.g. Checkbox's hidden input)
  locate?: (v: Record<string, string>, state: State) => { story: string; scope: string } | null; // full control over where each combo lives (null = not shown in any story, skipped)
  // The root's border is drawn inside its box and NOT counted in Figma's auto layout, so Figma's padding is
  // measured from the outer edge (code's padding + border). Only where code's padding is a calc() around the
  // border that no scale token can express (MultiSelect: (32 − 24) / 2 − 1px = 3px) — owner's decision 2026-10-20.
  // `true` = the root; a layer name = that layer (MultiSelect's bordered box is multi-select-field since the
  // form-field rebuild, not the root).
  borderOutsideLayout?: boolean | string;
  // Typography that changes by state (MenuItem: selected is medium): measure layout in every state, keyed with it.
  layoutPerState?: boolean;
  // Combinations code can't show (and Figma doesn't draw), e.g. a disabled checkbox with hover: not measured.
  skip?: (v: Record<string, string>, state: State) => boolean;
  /** A different story for some variants that still takes the URL args (unlike locate) — e.g. one with a selection. */
  storyOf?: (v: Record<string, string>) => string | undefined;
  /** pnpm figma:blueprint only: extra story args that render every optional part (an icon, an error message), so the
   *  blueprint has a layer for each BOOLEAN / INSTANCE_SWAP property to toggle. Colors measured here are unaffected. */
  blueprintArgs?: Record<string, string | boolean> | ((v: Record<string, string>) => Record<string, string | boolean>);
  /** A part code draws on a <canvas> (Chart): no layers to measure, so `pnpm figma:images` renders it as a picture for
   *  every Figma variant (`combos`: its props, the story args that draw it, and the list whose rows the variant shows)
   *  and figma:build draws that part as an image fill, its rows instances of the list's item (owner 2026-12-26). */
  images?: { part: string; combos: () => ImageCombo[] };
  /** pnpm figma:build only: the layer a Figma property shows or fills, when code's part isn't named after the prop
   *  (Alert's `dismissible` shows alert-close). */
  layerFor?: Record<string, string>;
  /** pnpm figma:build only: a TEXT property wired in some variants only (Combobox's one field text is `placeholder` in
   *  value.=empty and `value` in value.=selected), by variant property → value. */
  propertyWhen?: Record<string, Record<string, string>>;
  /** pnpm figma:blueprint only: an icon code lays absolutely over a field's start padding (Combobox's search icon, and
   *  padding-left = calc(12 + 16 + 8)) is drawn in the field's flow in Figma, which can't bind a calc: the field's
   *  paddingLeft and itemSpacing take these tokens instead (edge → icon, icon → text). */
  inlineStart?: { into: string; icon: string; paddingLeft: string; itemSpacing: string };
};

/** "Today" for every measurement: a component that marks the current day (Calendar) looks the same on every run. */
export const FIXED_TODAY = '2026-12-10T12:00:00';
/** Runs in the page before its scripts. Only Date stands still: Playwright's clock also stops performance.now(), and then
 *  an animated part (Switch's thumb) never reaches where it ends. */
export const fixToday = (today: string) => {
  const Real = Date;
  globalThis.Date = new Proxy(Real, {
    construct: (D, args) => (args.length ? Reflect.construct(D, args) : new Real(today)),
    get: (D, k) => (k === 'now' ? () => new Real(today).getTime() : Reflect.get(D, k)),
  });
};

// Stories with NO `play` function only: a play that fails puts Storybook's error overlay on top of the
// component, and every pointer state (hover/press) silently measures the overlay instead.
export const SPECS: Record<string, Spec> = {
  Chip: {
    story: 'components-chip--default',
    axes: { variant: ['neutral', 'info', 'success', 'warning', 'danger'], size: ['s', 'm'], disabled: ['false', 'true'] },
    states: ['default', 'hover', 'press', 'focus'],
    args: v => ({ variant: v.variant!, size: v.size!, disabled: v.disabled === 'true' }),
    // the pill is chip-shell (Figma's root); hover/press/focus go to the chip button inside it
    parts: { '(root)': { part: 'chip-shell', fill: true, stroke: true }, 'chip-label': { part: 'chip-label', text: true } },
    target: 'chip',
    // every optional part rendered so it's measured; Figma's dismissible toggles the chip-dismiss layer
    blueprintArgs: { icon: 'IconFilter', iconEnd: 'IconCheck', dismissible: true },
    layerFor: { dismissible: 'chip-dismiss' },
  },
  Input: {
    story: 'components-input--default',
    axes: { 'value.': ['empty', 'filled'], invalid: ['false', 'true'], disabled: ['false', 'true'], hideLabel: ['false', 'true'], fullWidth: ['false', 'true'], isLoading: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ label: 'Label', placeholder: 'Placeholder', required: true, description: 'Helper text', errorMessage: 'Error message', ...(v['value.'] === 'filled' ? { value: 'Typed text' } : {}),
      invalid: v.invalid === 'true', disabled: v.disabled === 'true', hideLabel: v.hideLabel === 'true', fullWidth: v.fullWidth === 'true', isLoading: v.isLoading === 'true' }),
    parts: {
      '(root)': { part: 'input-root' },
      'input-label': { part: 'input-label', text: true },
      'input-required': { part: 'input-required', text: true },
      'input-wrapper': { part: 'input-wrapper', fill: true, stroke: true },
      'input-field': { part: 'input-field', placeholder: true },
      // input-spinner holds a Spinner instance: its drawing's color and size are checked on Spinner's own set
      'input-description': { part: 'input-description', text: true },
      'input-error': { part: 'input-error', text: true },
    },
    target: 'input-field',
    // both icons rendered, so the builder has the layers icon. / iconEnd. toggle (Storybook maps the name to the Tabler icon)
    blueprintArgs: { icon: 'Search', iconEnd: 'Eye' },
  },
  FileInput: {
    story: 'components-fileinput--default',
    // value.=filled: the Chosen story's play picks report.pdf (code has no value prop: it follows the chosen files)
    storyOf: v => (v['value.'] === 'filled' ? 'components-fileinput--chosen' : undefined),
    axes: { 'value.': ['empty', 'filled'], invalid: ['false', 'true'], disabled: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ label: 'Attachment', invalid: v.invalid === 'true', disabled: v.disabled === 'true', fullWidth: v.fullWidth === 'true' }),
    parts: {
      '(root)': { part: 'file-input-root' },
      'file-input-label': { part: 'file-input-label', text: true },
      'file-input-required': { part: 'file-input-required', text: true },
      'file-input-wrapper': { part: 'file-input-wrapper', fill: true, stroke: true },
      'file-input-button': { part: 'file-input-button' },
      'file-input-value': { part: 'file-input-value', text: true },
      'file-input-description': { part: 'file-input-description', text: true },
      'file-input-error': { part: 'file-input-error', text: true },
    },
    target: 'file-input-wrapper',
    focusTarget: 'file-input-field',
    propertyWhen: { placeholder: { 'value.': 'empty' }, value: { 'value.': 'filled' } },
    layerFor: { placeholder: 'file-input-value', value: 'file-input-value', label: 'file-input-label-text' },
    blueprintArgs: { required: true, description: 'Description', errorMessage: 'Error message' },
  },
  Text: {
    story: 'components-text--default',
    axes: { variant: ['display-6xl-bold', 'display-5xl-bold', 'heading-4xl-bold', 'heading-3xl-bold', 'heading-2xl-bold', 'heading-xl-bold', 'heading-l-bold', 'heading-m-bold', 'body-l-regular', 'body-l-medium', 'body-m-regular', 'body-m-medium', 'body-m-semibold', 'body-s-regular', 'body-s-medium', 'caption-regular', 'caption-semibold', 'label-uppercase', 'code-regular'], as: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span'] },
    states: ['default'],
    args: v => ({ variant: v.variant!, as: v.as! }),
    parts: { '(root)': { part: 'text-root', text: true } },
    target: 'text-root',
  },
  Textarea: {
    story: 'components-textarea--with-character-count',
    axes: { 'value.': ['empty', 'filled'], invalid: ['false', 'true'], disabled: ['false', 'true'], hideLabel: ['false', 'true'], fullWidth: ['false', 'true'], resize: ['none', 'vertical', 'horizontal', 'both'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ label: 'Label', placeholder: 'Placeholder', required: true, description: 'Helper text', errorMessage: 'Error message', showCount: true, ...(v['value.'] === 'filled' ? { value: 'Some text the user wrote' } : {}),
      invalid: v.invalid === 'true', disabled: v.disabled === 'true', hideLabel: v.hideLabel === 'true', fullWidth: v.fullWidth === 'true', resize: v.resize! }),
    parts: {
      '(root)': { part: 'textarea-root' },
      'textarea-label': { part: 'textarea-label', text: true },
      'textarea-required': { part: 'textarea-required', text: true },
      'textarea-wrapper': { part: 'textarea-wrapper', fill: true, stroke: true },
      'textarea-field': { part: 'textarea-field', placeholder: true },
      'textarea-counter': { part: 'textarea-counter', text: true },
      'textarea-description': { part: 'textarea-description', text: true },
      'textarea-error': { part: 'textarea-error', text: true },
    },
    target: 'textarea-field',
  },
  Button: {
    story: 'components-button--full-width',
    axes: { variant: ['primary', 'secondary', 'ghost', 'danger'], size: ['s', 'm', 'l'], disabled: ['false', 'true'], isLoading: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'press', 'focus'],
    args: v => ({ children: 'Label', variant: v.variant!, size: v.size!, disabled: v.disabled === 'true', isLoading: v.isLoading === 'true', fullWidth: v.fullWidth === 'true' }),
    parts: { '(root)': { part: 'button', fill: true, stroke: true }, 'button-label': { part: 'button-label', text: true } },
    target: 'button',
    blueprintArgs: { icon: 'IconPlus', iconEnd: 'IconArrowRight' },
  },
  IconButton: {
    story: 'components-iconbutton--primary',
    axes: { variant: ['primary', 'secondary', 'ghost', 'danger'], size: ['s', 'm', 'l'], disabled: ['false', 'true'], isLoading: ['false', 'true'] },
    states: ['default', 'hover', 'press', 'focus'],
    args: v => ({ variant: v.variant!, size: v.size!, disabled: v.disabled === 'true', isLoading: v.isLoading === 'true' }),
    parts: { '(root)': { part: 'icon-button', fill: true, stroke: true } },
    target: 'icon-button',
  },
  Select: {
    story: 'components-select--default',
    axes: { 'value.': ['empty', 'selected'], invalid: ['false', 'true'], disabled: ['false', 'true'], hideLabel: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'focus', 'open'],
    // value.=selected is drawn in every state the empty field has (form-field rule, owner 2026-10-21)
    args: v => ({ label: 'Role', placeholder: 'Choose a role…', required: true, description: 'Helper text', errorMessage: 'Error message',
      ...(v['value.'] === 'selected' ? { value: 'designer' } : {}), invalid: v.invalid === 'true', disabled: v.disabled === 'true', hideLabel: v.hideLabel === 'true', fullWidth: v.fullWidth === 'true' }),
    parts: {
      '(root)': { part: 'select-root' },
      'select-label': { part: 'select-label', text: true },
      'select-required': { part: 'select-required', text: true },
      'select-trigger': { part: 'select-trigger', fill: true, stroke: true },
      'select-trigger-label': { part: 'select-trigger-label', text: true },
      'select-chevron': { part: 'select-chevron', text: true },
      'select-description': { part: 'select-description', text: true },
      'select-error': { part: 'select-error', text: true },
    },
    target: 'select-trigger',
  },
  Combobox: {
    story: 'components-combobox--default',
    axes: { 'value.': ['empty', 'selected'], invalid: ['false', 'true'], disabled: ['false', 'true'], hideLabel: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'focus', 'open'],
    // Select's model (contract figma.propertyMap.value): the field shows the placeholder (empty) or the chosen label (selected)
    args: v => ({ label: 'Country', placeholder: 'Search a country…', required: true, description: 'Helper text', errorMessage: 'Error message',
      ...(v['value.'] === 'selected' ? { value: 'spain' } : {}), invalid: v.invalid === 'true', disabled: v.disabled === 'true', hideLabel: v.hideLabel === 'true', fullWidth: v.fullWidth === 'true' }),
    parts: {
      '(root)': { part: 'combobox-root' },
      'combobox-label': { part: 'combobox-label', text: true },
      'combobox-required': { part: 'combobox-required', text: true },
      // the <input> is both the bordered box and its text: the frame takes its fill/border, the text layer inside its
      // placeholder (empty) or value color (selected)
      'combobox-input': { part: 'combobox-input', fill: true, stroke: true },
      'combobox-input-text': { part: 'combobox-input', placeholder: true },
      'combobox-icon': { part: 'combobox-icon', text: true },
      'combobox-chevron': { part: 'combobox-chevron', text: true },
      'combobox-description': { part: 'combobox-description', text: true },
      'combobox-error': { part: 'combobox-error', text: true },
    },
    target: 'combobox-input',
    // one text layer in the field (contract figma.propertyMap.value): the placeholder when empty, the chosen label when selected
    layerFor: { value: 'combobox-input-text', placeholder: 'combobox-input-text' },
    propertyWhen: { value: { 'value.': 'selected' }, placeholder: { 'value.': 'empty' } },
    // the CSS comment's own split: edge → icon 12px (primitive spacing-75), icon → text 8px (spacing-xs)
    inlineStart: { into: 'combobox-input', icon: 'combobox-icon', paddingLeft: '--helix-primitive-spacing-75', itemSpacing: '--helix-spacing-xs' },
  },
  Checkbox: {
    story: 'components-checkbox--with-description',
    axes: { checked: ['false', 'true'], indeterminate: ['false', 'true'], invalid: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ checked: v.checked === 'true', indeterminate: v.indeterminate === 'true', invalid: v.invalid === 'true', disabled: v.disabled === 'true', required: true }),
    // code shows the error INSTEAD of the description: only the invalid variants get it
    blueprintArgs: (v): Record<string, string> => (v.invalid === 'true' ? { errorMessage: 'Error message' } : {}),
    parts: {
      'checkbox-control': { part: 'checkbox-control', fill: true, stroke: true },
      'checkbox-text': { part: 'checkbox-text', text: true },
      'checkbox-required': { part: 'checkbox-required', text: true },
      'checkbox-description': { part: 'checkbox-description', text: true },
    },
    target: 'checkbox-label',
    focusTarget: 'checkbox-input',
    // contracts/components/Checkbox.json → figma.variantCombinations: 21 variants
    skip: v => v.checked === 'true' && v.indeterminate === 'true', // code shows indeterminate; disabled: the standard's rule
  },
  RadioGroup: {
    story: 'components-radiogroup--default',
    axes: { orientation: ['vertical', 'horizontal'], invalid: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default'],
    args: v => ({ orientation: v.orientation!, invalid: v.invalid === 'true', disabled: v.disabled === 'true', required: true,
      description: 'Helper text', errorMessage: v.invalid === 'true' ? 'Error message' : '' }),
    parts: {
      '(root)': { part: 'radio-group' },
      'radio-options': { part: 'radio-options' },
      'radio-legend': { part: 'radio-legend', text: true },
      'radio-required': { part: 'radio-required', text: true },
      'radio-description': { part: 'radio-description', text: true },
      'radio-error': { part: 'radio-error', text: true },
    },
    target: 'radio-group',
  },
  Switch: {
    story: 'components-switch--checked',
    axes: { checked: ['false', 'true'], size: ['s', 'm'], hideLabel: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ checked: v.checked === 'true', size: v.size!, hideLabel: v.hideLabel === 'true', disabled: v.disabled === 'true' }),
    parts: {
      'switch-track': { part: 'switch-track', fill: true },
      'switch-thumb': { part: 'switch-thumb', fill: true },
      'switch-label': { part: 'switch-label', text: true },
      'switch-description': { part: 'switch-description', text: true },
    },
    target: 'switch-track',
    // disabled and hideLabel only at state=default — the standard's variant rules
  },
  Card: {
    story: 'components-card--default',
    axes: { padding: ['default', 'none'] },
    states: ['default'],
    args: v => ({ padding: v.padding, showHeader: true }),
    parts: {
      '(root)': { part: 'card-root', fill: true, stroke: true },
      'card-header': { part: 'card-header', text: true },
      'card-body': { part: 'card-body', text: true },
    },
    target: 'card-root',
  },
  NavItem: {
    story: 'components-navitem--default',
    axes: { current: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ current: v.current === 'true' }),
    // current's fill is on nav-item-indicator (the sliding motion.span); Figma puts it on the root
    parts: {
      '(root)': { part: 'nav-item', fill: true },
      'nav-item-indicator': { part: 'nav-item-indicator', fill: true },
      'nav-item-icon': { part: 'nav-item-icon', text: true },
      'nav-item-label': { part: 'nav-item-label', text: true },
    },
    target: 'nav-item',
  },
  Avatar: {
    story: 'components-avatar--default',
    // src.=true: the With image story's photo (Figma can't load a URL: its image fill is changed per instance)
    axes: { size: ['s', 'm', 'l'], 'src.': ['false', 'true'] },
    states: ['default'],
    args: v => ({ size: v.size!, label: 'Pau Torres', ...(v['src.'] === 'true' ? { src: 'avatars/pau.jpg' } : {}) }),
    parts: { '(root)': { part: 'avatar-root', fill: true }, 'avatar-image': { part: 'avatar-image' }, 'avatar-initials': { part: 'avatar-initials', text: true } },
    target: 'avatar-root',
  },
  PageHeader: {
    story: 'layout-pageheader--default',
    axes: { level: ['1', '2'] },
    states: ['default'],
    args: v => ({ level: Number(v.level) as unknown as string }),
    parts: { 'page-header-title': { part: 'page-header-title', text: true }, 'page-header-description': { part: 'page-header-description', text: true } },
    target: 'page-header-root',
  },
  Spinner: {
    story: 'components-spinner--sizes',
    axes: { size: ['12', '14', '16', '18', '20', '24', '28', '32', '36', '40'] },
    states: ['default'],
    args: () => ({}),
    parts: { '(root)': { part: 'spinner' }, 'spinner-vector': { part: 'spinner', text: true, svg: true } },
    target: 'spinner',
    scope: v => `div:has(> [data-helix-part="spinner"][data-size="${v.size}"])`,
  },
  Badge: {
    story: 'components-badge--default',
    axes: { variant: ['neutral', 'info', 'success', 'warning', 'danger'], size: ['xs', 's'] },
    states: ['default'],
    args: v => ({ variant: v.variant!, size: v.size! }),
    parts: { '(root)': { part: 'badge', fill: true, stroke: true }, 'badge-label': { part: 'badge-label', text: true } },
    target: 'badge',
    blueprintArgs: { icon: 'Check' },
  },
  Accordion: {
    story: 'components-accordion--default',
    axes: { expanded: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default', 'focus'],
    args: v => ({ defaultExpanded: v.expanded === 'true', disabled: v.disabled === 'true' }),
    skip: (v, s) => v.disabled === 'true' && s !== 'default', // disabled has no focus (disabled-state.md)
    parts: {
      '(root)': { part: 'accordion-root', fill: true, stroke: true },
      'accordion-title': { part: 'accordion-title', text: true },
      'accordion-chevron': { part: 'accordion-chevron', text: true },
    },
    target: 'accordion-header',
  },
  AvatarGroup: {
    story: 'components-avatargroup--with-overflow',
    axes: { size: ['s', 'm', 'l'] },
    states: ['default'],
    args: v => ({ size: v.size! }),
    parts: { '(root)': { part: 'avatar-group-root' }, 'avatar-group-overflow': { part: 'avatar-group-overflow', fill: true }, 'count': { part: 'avatar-group-overflow', text: true } },
    target: 'avatar-group-root',
  },
  List: {
    story: 'components-list--default',
    // options is a list-count axis (how many rows): measured once, drawn at every count by pnpm figma:build
    axes: {},
    states: ['default'],
    args: () => ({}),
    parts: {
      '(root)': { part: 'list-root' },
      'list-item': { part: 'list-item', stroke: true },
      'list-item-avatar': { part: 'list-item-avatar' },
      'list-item-content': { part: 'list-item-content' },
      'list-item-label': { part: 'list-item-label', text: true },
      'list-item-description': { part: 'list-item-description', text: true },
      'list-item-label-end': { part: 'list-item-label-end', text: true },
      'list-item-actions': { part: 'list-item-actions' },
    },
    target: 'list-root',
  },
  // list sets (list-count): measured once from the story's options; pnpm figma:build draws options 2–7 as instances of
  // the item component (contract figma.childProps), each row's texts and checked / disabled flags from code
  DatePicker: {
    story: 'components-datepicker--default',
    axes: { invalid: ['false', 'true'], disabled: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'focus', 'open'],
    args: v => ({ label: 'Date', required: true, description: 'Helper text', invalid: v.invalid === 'true', disabled: v.disabled === 'true', fullWidth: v.fullWidth === 'true' }),
    // code shows the error instead of the description: only the invalid variants get it
    blueprintArgs: (v): Record<string, string> => (v.invalid === 'true' ? { errorMessage: 'Error message' } : {}),
    parts: {
      '(root)': { part: 'date-picker-root' },
      'date-picker-label': { part: 'date-picker-label', text: true },
      'date-picker-required': { part: 'date-picker-required', text: true },
      'date-picker-wrapper': { part: 'date-picker-wrapper', fill: true, stroke: true },
      'date-picker-description': { part: 'date-picker-description', text: true },
      'date-picker-error': { part: 'date-picker-error', text: true },
    },
    target: 'date-picker-wrapper',
    focusTarget: 'date-picker-input', // focus lands in the text field; the wrapper shows it with :focus-within
  },
  DateRangePicker: {
    story: 'components-daterangepicker--default',
    axes: { invalid: ['false', 'true'], disabled: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'focus', 'open'],
    args: v => ({ label: 'Dates', required: true, description: 'Helper text', invalid: v.invalid === 'true', disabled: v.disabled === 'true', fullWidth: v.fullWidth === 'true' }),
    blueprintArgs: (v): Record<string, string> => (v.invalid === 'true' ? { errorMessage: 'Error message' } : {}),
    parts: {
      '(root)': { part: 'date-range-picker-root' },
      'date-range-picker-label': { part: 'date-range-picker-label', text: true },
      'date-range-picker-required': { part: 'date-range-picker-required', text: true },
      'date-range-picker-wrapper': { part: 'date-range-picker-wrapper', fill: true, stroke: true },
      'date-range-picker-separator': { part: 'date-range-picker-separator', text: true, svg: true },
      'date-range-picker-description': { part: 'date-range-picker-description', text: true },
      'date-range-picker-error': { part: 'date-range-picker-error', text: true },
    },
    target: 'date-range-picker-wrapper',
    focusTarget: 'date-range-picker-start', // focus lands in the text field; the wrapper shows it with :focus-within
  },
  Table: {
    story: 'components-table--default',
    // no VARIANT of its own in Figma (a COMPONENT): its rows are TableRow instances, hover is the row's own state
    axes: {},
    states: ['default'],
    args: () => ({}),
    parts: {
      // header cells and cells are TableHeaderCell / TableCell instances: their texts are checked on their own components
      '(root)': { part: 'table', fill: true, stroke: true },
    },
    target: 'table',
  },
  Icon: {
    story: 'components-icon--default',
    // Icon has no set of its own: the ✨ Icons page holds one COMPONENT per Tabler icon (icons-to-figma). Its spec
    // measures the drawing's size and color so the audit checks every instance against code
    axes: {},
    states: ['default'],
    args: () => ({}),
    parts: { '(root)': { part: 'icon-root' } }, // its color is the instance's: set where it is used
    target: 'icon-root',
  },
  Chart: {
    story: 'components-chart--default',
    // categories and series are list-count axes: the layers are measured once, from a story with several legend rows
    axes: { variant: ['line', 'area', 'bar', 'stacked-bar', 'donut', 'timeline'] },
    states: ['default', 'hover'],
    args: v => ({ variant: v.variant! }),
    locate: v => ({ story: v.variant === 'donut' ? 'components-chart--donut' : 'components-chart--stacked-bar', scope: '[data-helix-part="chart-root"]' }),
    parts: {
      '(root)': { part: 'chart-root' },
      'chart-legend': { part: 'chart-legend' },
      'chart-legend-swatch': { part: 'chart-legend-swatch', fill: true },
    },
    target: 'chart-canvas',
    images: { part: 'chart-canvas', combos: chartCombos },
  },
  ChipGroup: {
    story: 'components-chipgroup--default',
    axes: { size: ['s', 'm'], disabled: ['false', 'true'] },
    // options is a list-count axis: measured once from the story's chips, drawn at every count as Chip instances
    states: ['default'],
    args: v => ({ size: v.size!, disabled: v.disabled === 'true' }),
    parts: { '(root)': { part: 'chip-group' } },
    target: 'chip-group',
  },
  Tabs: {
    story: 'components-tabs--default',
    // options is a list-count axis: measured once from the story's tabs, drawn at every count as TabsItem instances
    axes: { orientation: ['horizontal', 'vertical'] },
    states: ['default'],
    args: v => ({ orientation: v.orientation! }),
    parts: {
      '(root)': { part: 'tabs-root' },
      'tabs-list': { part: 'tabs-list', stroke: true },
      'tabs-indicator': { part: 'tabs-indicator', fill: true },
      // the panel is a native Figma SLOT: Figma names a slot's layer after its property (children), so the layer can't
      // be called tabs-panel; its text is the story's content, not Tabs' own paint (owner 2026-12-26)
      children: { part: 'tabs-panel' },
    },
    target: 'tabs-root',
  },
  Menu: {
    story: 'components-menu--default',
    axes: { multiple: ['false', 'true'] },
    states: ['default'],
    args: v => ({ expanded: true, multiple: v.multiple === 'true' }),
    parts: {
      '(root)': { part: 'menu', fill: true, stroke: true },
      'menu-item': { part: 'menu-item', fill: true },
      'menu-item-label': { part: 'menu-item', text: true },
    },
    target: 'menu',
  },
  SegmentedControl: {
    story: 'components-segmentedcontrol--default',
    axes: { disabled: ['false', 'true'] },
    states: ['default'],
    args: v => ({ disabled: v.disabled === 'true' }),
    parts: {
      '(root)': { part: 'segmented-control-root', fill: true },
      'segmented-control-item-label': { part: 'segmented-control-item-label', text: true },
    },
    target: 'segmented-control-root',
  },
  CheckboxGroup: {
    story: 'components-checkboxgroup--default',
    axes: { orientation: ['vertical', 'horizontal'], invalid: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default'],
    args: v => ({ orientation: v.orientation!, invalid: v.invalid === 'true', disabled: v.disabled === 'true', required: true,
      description: 'Helper text', errorMessage: v.invalid === 'true' ? 'Error message' : '' }),
    parts: {
      '(root)': { part: 'checkbox-group' },
      'checkbox-group-options': { part: 'checkbox-group-options' },
      'checkbox-group-legend': { part: 'checkbox-group-legend', text: true },
      'checkbox-group-required': { part: 'checkbox-group-required', text: true },
      'checkbox-group-description': { part: 'checkbox-group-description', text: true },
      'checkbox-group-error': { part: 'checkbox-group-error', text: true },
    },
    target: 'checkbox-group',
  },
  FAB: {
    story: 'components-fab--default',
    axes: { expanded: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default', 'hover', 'press', 'focus'],
    args: () => ({}),
    parts: { 'fab-root': { part: 'fab-root', fill: true }, 'fab-icon': { part: 'fab-icon', text: true } },
    target: 'fab-root',
    // a disabled FAB can't open: disabled exists only collapsed (9 variants)
    skip: v => v.expanded === 'true' && v.disabled === 'true',
    locate: (v, s) => v.expanded === 'true' ? { story: 'components-fab--expanded', scope: '[data-helix-part="fab-root-wrapper"]' }
      : { story: v.disabled === 'true' ? 'components-fab--disabled' : 'components-fab--default', scope: '[data-helix-part="fab-root-wrapper"]' },
  },
  MultiSelect: {
    story: 'components-multiselect--default',
    storyOf: v => v.value === 'selected' ? 'components-multiselect--with-selection' : undefined,
    axes: { value: ['empty', 'selected'], invalid: ['false', 'true'], disabled: ['false', 'true'], hideLabel: ['false', 'true'], fullWidth: ['false', 'true'] },
    states: ['default', 'hover', 'focus', 'open'],
    args: v => ({ label: 'Skills', placeholder: 'Choose skills…', required: true, description: 'Helper text', errorMessage: 'Error message',
      invalid: v.invalid === 'true', disabled: v.disabled === 'true', hideLabel: v.hideLabel === 'true', fullWidth: v.fullWidth === 'true' }),
    parts: {
      '(root)': { part: 'multi-select-root' },
      'multi-select-label': { part: 'multi-select-label', text: true },
      'multi-select-required': { part: 'multi-select-required', text: true },
      'multi-select-field': { part: 'multi-select-field', fill: true, stroke: true },
      'multi-select-placeholder': { part: 'multi-select-placeholder', text: true },
      'multi-select-chevron': { part: 'multi-select-chevron', text: true },
      'multi-select-description': { part: 'multi-select-description', text: true },
      'multi-select-error': { part: 'multi-select-error', text: true },
    },
    target: 'multi-select-trigger',
    borderOutsideLayout: 'multi-select-field',
  },
  RadioButton: {
    story: 'components-radiobutton--with-description',
    axes: { checked: ['false', 'true'], invalid: ['false', 'true'], disabled: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ checked: v.checked === 'true', invalid: v.invalid === 'true', disabled: v.disabled === 'true', required: true }),
    // the error message rendered (code shows it when invalid), so errorMessage. has its layer
    blueprintArgs: v => (v.invalid === 'true' ? { errorMessage: 'Error message' } : {}),
    parts: {
      'radio-control': { part: 'radio-control', fill: true, stroke: true },
      'radio-dot': { part: 'radio-dot', fill: true },
      'radio-item-label': { part: 'radio-item-label', text: true },
      'radio-item-required': { part: 'radio-item-required', text: true },
      'radio-item-description': { part: 'radio-item-description', text: true },
    },
    target: 'radio-item',
    focusTarget: 'radio-input',
    // 14 variants: disabled only at state=default and valid — the standard's rule, applied below
  },
  SegmentedControlItem: {
    story: 'components-segmentedcontrol--default',
    axes: { checked: ['false', 'true'] },
    states: ['default', 'hover', 'focus', 'disabled'],
    args: () => ({}),
    parts: { 'segmented-control-item-label': { part: 'segmented-control-item-label', text: true } },
    target: 'segmented-control-item',
    locate: (v, s) => {
      const sel = v.checked === 'true' ? '[data-helix-part="segmented-control-item"][aria-checked="true"]' : '[data-helix-part="segmented-control-item"][aria-checked="false"]';
      return { story: s === 'disabled' ? 'components-segmentedcontrol--disabled' : 'components-segmentedcontrol--default', scope: sel };
    },
  },
  TabsItem: {
    story: 'components-tabs--default',
    axes: { selected: ['false', 'true'], orientation: ['horizontal', 'vertical'] }, // orientation: the indicator moves to the right edge (owner 2026-12-26)
    states: ['default', 'hover', 'focus', 'disabled'],
    args: () => ({}),
    parts: { 'tabs-tab-label': { part: 'tabs-tab-label', text: true }, 'tabs-indicator': { part: 'tabs-indicator', fill: true } },
    target: 'tabs-tab',
    skip: (v, s) => v.selected === 'true' && s === 'disabled', // a disabled tab is never the selected one
    locate: (v, s) => {
      if (s === 'disabled') return { story: 'components-tabs--with-disabled-tab', scope: '[data-helix-part="tabs-tab"]:disabled' };
      const sel = v.selected === 'true' ? '[data-helix-part="tabs-tab"][aria-selected="true"]' : '[data-helix-part="tabs-tab"][aria-selected="false"]:not(:disabled)';
      return { story: v.orientation === 'vertical' ? 'components-tabs--vertical' : 'components-tabs--default', scope: sel };
    },
  },
  Popover: {
    story: 'components-popover--default',
    axes: { placement: ['top', 'bottom', 'left', 'right'], expanded: ['true'] }, // expanded=false draws only the trigger: no panel to measure
    states: ['default'],
    args: v => ({ placement: v.placement!, expanded: true }),
    parts: {
      'popover-content': { part: 'popover-content', fill: true, stroke: true },
      'popover-title': { part: 'popover-title', text: true },
      'popover-body-text': { part: 'popover-body', text: true },
    },
    target: 'popover-content',
  },
  Tooltip: {
    story: 'components-tooltip--default',
    axes: { placement: ['top', 'bottom', 'left', 'right'], expanded: ['true'] }, // expanded=false draws only the trigger
    states: ['default'],
    args: v => ({ placement: v.placement!, expanded: true }),
    // measured from tooltip-root, like Popover: the trigger (children, an INSTANCE_SWAP in Figma) and the bubble beside it
    parts: { 'tooltip-content': { part: 'tooltip-content', fill: true }, 'tooltip-content-text': { part: 'tooltip-content', text: true } },
    target: 'tooltip-content',
  },
  MenuItem: {
    story: 'components-menu--states',
    axes: {},
    states: ['default', 'hover', 'selected', 'disabled'],
    args: () => ({}),
    parts: { '(root)': { part: 'menu-item', fill: true }, 'menu-item-label': { part: 'menu-item', text: true } }, // the label span only renders next to a labelEnd
    target: 'menu-item',
    layoutPerState: true,
    locate: (_v, s) => ({
      story: 'components-menu--states',
      scope: s === 'selected' ? '[data-helix-part="menu-item"][aria-selected="true"]'
        : s === 'disabled' ? '[data-helix-part="menu-item"]:disabled'
        : '[data-helix-part="menu-item"]:not([aria-selected="true"]):not(:disabled)',
    }),
  },
  // Overlays: their Opened stories open them in a play function that only clicks the trigger (it never
  // fails), so measuring after it is safe.
  Modal: {
    story: 'components-modal--opened',
    axes: { variant: ['primary', 'danger'] },
    states: ['default'],
    args: v => ({ variant: v.variant! }),
    parts: { '(root)': { part: 'modal-root', fill: true }, 'modal-title': { part: 'modal-title', text: true }, 'modal-body': { part: 'modal-body', text: true } },
    target: 'modal-root',
    scope: () => '[data-helix-part="modal-root"][open]',
    // every footer action rendered, so each of the three BOOLEANs has the Button it shows
    blueprintArgs: { primaryActionLabel: 'Save', secondaryActionLabel: 'Cancel', tertiaryActionLabel: 'Learn more' },
  },
  SidePanel: {
    story: 'components-sidepanel--default',
    axes: { placement: ['right', 'bottom'] },
    states: ['default'],
    args: v => ({ placement: v.placement!, expanded: true }),
    layerFor: { showCloseButton: 'side-panel-close' },
    parts: { '(root)': { part: 'side-panel-root', fill: true }, 'side-panel-title': { part: 'side-panel-title', text: true }, 'side-panel-body': { part: 'side-panel-body', text: true } },
    target: 'side-panel-root',
    scope: () => '[data-helix-part="side-panel-root"][open]',
  },
  Alert: {
    story: 'components-alert--with-action-and-close',
    axes: { variant: ['neutral', 'info', 'success', 'warning', 'danger'] },
    states: ['default'],
    args: v => ({ variant: v.variant! }),
    parts: { '(root)': { part: 'alert', fill: true, stroke: true }, 'alert-icon': { part: 'alert-icon', text: true }, 'alert-label': { part: 'alert-label', text: true }, 'alert-description': { part: 'alert-description', text: true } },
    target: 'alert',
    layerFor: { dismissible: 'alert-close', primaryActionLabel: 'alert-action' },
  },
  Calendar: {
    story: 'components-calendar--default',
    axes: { range: ['false', 'true'] },
    states: ['default', 'hover', 'focus'],
    args: v => ({ range: v.range === 'true' }),
    storyOf: v => (v.range === 'true' ? 'components-calendar--range' : undefined), // a range needs a { start, end } value, which the URL can't carry
    parts: {
      '(root)': { part: 'calendar-root' },
      'calendar-title': { part: 'calendar-title', text: true },
      'calendar-weekday': { part: 'calendar-weekday', text: true },
      'calendar-day': { part: 'calendar-day', fill: true },
      'calendar-day-text': { part: 'calendar-day', text: true },
    },
    target: 'calendar-day',
  },
  Toast: {
    story: 'components-toast--shown',
    axes: { variant: ['neutral', 'info', 'success', 'warning', 'danger'] },
    states: ['default'],
    args: v => ({ variant: v.variant!, label: 'Published', description: 'Your changes are now live.' }),
    parts: { '(root)': { part: 'toast', fill: true, stroke: true }, 'toast-icon': { part: 'toast-icon', text: true }, 'toast-title': { part: 'toast-title', text: true }, 'toast-description': { part: 'toast-description', text: true } },
    target: 'toast',
    scope: v => `[data-helix-part="toast"][data-variant="${v.variant}"]`,
  },
  ChartLegendItem: {
    story: 'components-chart--bar',
    axes: { pressed: ['true'] },  // pressed=false needs a click (LegendToggle's play), so only the shown state is measured
    states: ['default', 'hover', 'press', 'focus'],
    args: () => ({}),
    parts: { '(root)': { part: 'chart-legend-item', fill: true, stroke: true }, 'chart-legend-swatch': { part: 'chart-legend-swatch', fill: true }, 'label': { part: 'chart-legend-item', text: true } },
    target: 'chart-legend-item',
    scope: () => 'button[data-helix-part="chart-legend-item"]:first-of-type',
  },
};

export const toHex = (css: string): string => {
  if (!css || css === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(css)) return 'none';
  let m = css.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return '#' + m.slice(1, 4).map(x => Number(x).toString(16).padStart(2, '0')).join('');
  m = css.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/);
  if (m) return '#' + m.slice(1, 4).map(x => Math.round(Number(x) * 255).toString(16).padStart(2, '0')).join('');
  return css;
};

async function measure(page: Page, spec: Spec, v: Record<string, string>, state: State, theme: 'light' | 'dark') {
  const scope = spec.scope ? spec.scope(v) : null;
  await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
  await page.mouse.move(0, 0);
  const scoped = scope ? page.locator(scope).first() : null;
  const target = !scoped ? page.locator(`[data-helix-part="${spec.target}"]`).first()
    : (await scoped.evaluate((el, t) => el.matches(`[data-helix-part="${t}"]`), spec.target)) ? scoped
    : scoped.locator(`[data-helix-part="${spec.target}"]`).first(); // e.g. the chip button inside chip-shell
  if (state === 'hover' || state === 'press') {
    const box = await target.boundingBox(); // a real pointer move — locator.hover() can stall on Storybook's own overlays
    if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }
  if (state === 'press') await page.mouse.down();
  if (state === 'focus') { await page.keyboard.press('Shift'); await (spec.focusTarget ? (scoped ?? page).locator(`[data-helix-part="${spec.focusTarget}"]`).first() : target).focus(); }
  if (state === 'open') { await page.keyboard.press('Escape'); await target.click(); } // e.g. Select: a real click opens the menu (closed first — the other theme's pass left it open)
  await page.waitForTimeout(350); // let CSS transitions finish
  const raw = await page.evaluate(({ parts, scope }) => {
    const root: ParentNode = (scope && document.querySelector(scope)?.parentElement) || document;
    const out: Record<string, Record<string, string>> = {};
    for (const [layer, p] of Object.entries(parts)) {
      const el = scope && document.querySelector(scope)?.matches(`[data-helix-part="${p.part}"]`) ? document.querySelector(scope) : (scope ? document.querySelector(scope)?.querySelector(`[data-helix-part="${p.part}"]`) : root.querySelector(`[data-helix-part="${p.part}"]`));
      if (!el) continue;
      const cs = getComputedStyle(el);
      // not rendered in this combination (e.g. Radio's dot at scale 0 when unchecked) → no Figma layer to compare
      const box = el.getBoundingClientRect();
      // (1px = sr-only, e.g. hideLabel — also anything inside a sr-only ancestor, like the label's required *)
      let srOnly = false; for (let a: Element | null = el; a; a = a.parentElement) { const r = a.getBoundingClientRect(); if (r.width <= 1 && r.height <= 1) { srOnly = true; break; } }
      if (srOnly || box.width === 0 || box.height === 0 || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      out[layer] = {};
      if (p.fill) out[layer]!.fill = cs.backgroundColor;
      if (p.stroke) { const side = (['Top', 'Bottom', 'Left', 'Right'] as const).find(k => parseFloat(cs[`border${k}Width`]) > 0); out[layer]!.stroke = side ? cs[`border${side}Color`] : 'transparent'; } // a one-side border (List rows: bottom only) is still the stroke
      // the focus indicator code draws on this part: an outline (Button: Figma's two-shadow ring) or a spread-only
      // box-shadow glow (form fields: Figma's shadow / focus effect style), in every state that shows it (open too)
      if (p.fill || p.stroke) { const ring = (cs => cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? 'outline' : (m => m ? 'glow:' + parseFloat(m[1]) : null)((/inset/.test(cs.boxShadow) ? null : /(?:^|[\s)])0px 0px 0px (\d+(?:\.\d+)?)px/.exec(cs.boxShadow))))(cs); if (ring) out[layer]!.ring = ring; }
      // a Figma TEXT layer's fill is its text color; an icon part's is its svg's (Icon can set its own color)
      const svg = /icon|chevron/.test(p.part) ? el.querySelector('svg') : null;
      // Tabler's `color` prop is the svg's stroke attribute (currentColor unless Icon is given a color)
      // (filled icons, e.g. Toast's, carry it in fill instead)
      const paint = svg ? [getComputedStyle(svg).stroke, getComputedStyle(svg).fill].find(x => /^rgb|^color/.test(x)) : undefined;
      if (p.text) out[layer]!.fill = svg ? (paint ?? getComputedStyle(svg).color) : cs.color;
      // the Figma layer shows the placeholder while the field is empty, the typed text once it has a value (value.=filled)
      if (p.placeholder) out[layer]!.fill = (el as HTMLInputElement).value ? getComputedStyle(el).color : getComputedStyle(el, '::placeholder').color;
    }
    return out;
  }, { parts: spec.parts, scope });
  // release away from the target: down + up on it would be a click (a toggle like Chart's legend flips)
  if (state === 'press') { await page.mouse.move(0, 0); await page.mouse.up(); }
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([p, c]) => [p, p === 'ring' ? c : toHex(c)]))]));
}

// ── Layout ──────────────────────────────────────────────────────────────────
type Measured = { value: number | string; token: string | null; figma: string | null };
const BOX = { height: 'height', paddingTop: 'padding-top', paddingRight: 'padding-right', paddingBottom: 'padding-bottom', paddingLeft: 'padding-left', itemSpacing: 'gap', cornerRadius: 'border-top-left-radius' } as const;
const ICON = { width: 'width', height: 'height' } as const;
const TYPE = { fontSize: 'font-size', lineHeight: 'line-height', fontWeight: 'font-weight', fontFamily: 'font-family' } as const;

// The declared value of `prop` in a shorthand: padding 1–4 values, gap row/column, border-radius' first corner.
function fromShorthand(shorthand: string, value: string, prop: string): string | undefined {
  // split on top-level spaces only: `24px calc(var(--x) * 2 + 40px) 0 24px` is four values, whatever the parens hold
  const parts: string[] = [];
  let depth = 0, cur = '';
  for (const ch of value.trim()) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) { if (cur) parts.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) parts.push(cur);
  const at = (i: number) => parts[i] ?? parts[0];
  if (shorthand === 'padding') {
    const [t, r = t, b = t, l = r] = parts;
    return { 'padding-top': t, 'padding-right': r, 'padding-bottom': b, 'padding-left': l }[prop];
  }
  // the logical ones, left to right: inline = left right, block = top bottom (DatePicker's padding-inline: s 2xs)
  if (shorthand === 'padding-inline') return { 'padding-left': at(0), 'padding-right': at(1) }[prop];
  if (shorthand === 'padding-block') return { 'padding-top': at(0), 'padding-bottom': at(1) }[prop];
  if (shorthand === 'padding-inline-start' || shorthand === 'padding-inline-end') return prop === (shorthand.endsWith('start') ? 'padding-left' : 'padding-right') ? value : undefined;
  if (shorthand === 'padding-block-start' || shorthand === 'padding-block-end') return prop === (shorthand.endsWith('start') ? 'padding-top' : 'padding-bottom') ? value : undefined;
  if (shorthand === 'gap' && (prop === 'row-gap' || prop === 'column-gap')) return prop === 'row-gap' ? at(0) : at(1);
  if (shorthand === 'border-radius') {
    const [tl, tr = tl, br = tl, bl = tr] = parts;
    return { 'border-top-left-radius': tl, 'border-top-right-radius': tr, 'border-bottom-right-radius': br, 'border-bottom-left-radius': bl }[prop];
  }
  // colors (pnpm figma:blueprint): the one var() of a background / border shorthand
  if ((shorthand === 'background' && prop === 'background-color') || (/^border(-top|-color)?$/.test(shorthand) && prop === 'border-top-color')) return value.match(/var\([^()]*(?:\([^()]*\))?[^()]*\)/)?.[0];
  return undefined;
}
const SHORTHAND: Record<string, string[]> = { 'padding-top': ['padding', 'padding-block', 'padding-block-start'], 'padding-right': ['padding', 'padding-inline', 'padding-inline-end'], 'padding-bottom': ['padding', 'padding-block', 'padding-block-end'], 'padding-left': ['padding', 'padding-inline', 'padding-inline-start'], 'row-gap': ['gap'], 'column-gap': ['gap'], 'border-top-left-radius': ['border-radius'], 'border-top-right-radius': ['border-radius'], 'border-bottom-left-radius': ['border-radius'], 'border-bottom-right-radius': ['border-radius'], 'background-color': ['background'], 'border-top-color': ['border', 'border-top', 'border-color'] };

/** Which --helix-* variable sets `prop` on the element marked [data-figma-measure]: every declaration the
 *  cascade matched for it (inline first, then the most specific rule), and the first whose value — resolved
 *  on that element — equals the computed one. Checking the value makes the answer right whatever the
 *  cascade order (layers, specificity) the protocol lists rules in. */
export async function declaredVar(page: Page, cdp: CDPSession, prop: string): Promise<string | null> {
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-figma-measure]' });
  if (!nodeId) return null;
  const matched: any = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
  const styles = [matched.inlineStyle, ...[...(matched.matchedCSSRules ?? [])].reverse().map((m: any) => m.rule.style)].filter(Boolean);
  const candidates: string[] = [];
  for (const st of styles) for (const cp of st.cssProperties ?? []) {
    if (cp.disabled || cp.parsedOk === false || !cp.value?.includes('var(')) continue;
    if (cp.name === prop) candidates.push(cp.value);
    else if (SHORTHAND[prop]?.includes(cp.name)) { const v = fromShorthand(cp.name, cp.value, prop); if (v?.includes('var(')) candidates.push(v); }
  }
  for (const c of candidates) {
    const same = await page.evaluate(({ prop, c }) => {
      const el = document.querySelector('[data-figma-measure]') as HTMLElement;
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;display:block';
      probe.style.setProperty(prop, c.replace(/ !important$/, ''));
      // an <input> renders no children: probe beside it (the --helix-* vars are the same there)
      (/^(input|textarea|select|img)$/i.test(el.tagName) ? el.parentElement! : el).appendChild(probe);
      const got = getComputedStyle(probe).getPropertyValue(prop);
      probe.remove();
      return got === getComputedStyle(el).getPropertyValue(prop);
    }, { prop, c });
    // only a value that IS one variable (var(--x), with or without a fallback): a calc() mixing it with a number
    // (a header padding × 2 + 40px) comes from no single token, so it's reported, never bound to the var inside
    const v = /^var\(--helix-[\w-]+(,.*)?\)( !important)?$/.test(c.trim()) ? c.match(/var\((--helix-[\w-]+)/)?.[1] : undefined;
    if (same && v) return v;
  }
  return null;
}

async function measureLayout(page: Page, cdp: CDPSession, spec: Spec, scope: string | null) {
  const out: Record<string, Record<string, Measured | string>> = {};
  for (const [layer, p] of Object.entries(spec.parts)) {
    const isIcon = !!p.svg || /icon|chevron|indicator-mark|spinner/.test(p.part); // an svg slot (DateRangePicker's separator arrow), a chevron is an icon too (Accordion, Select, MultiSelect), and so is a spinner (Input)
    const kinds = { box: layer === '(root)', icon: isIcon, type: !!(p.text || p.placeholder) && !isIcon };
    if (!kinds.box && !kinds.icon && !kinds.type) continue;
    const found = await page.evaluate(({ part, scope, svg }) => {
      document.querySelectorAll('[data-figma-measure]').forEach(e => e.removeAttribute('data-figma-measure'));
      const sc = scope ? document.querySelector(scope) : null;
      const slot = sc?.matches(`[data-helix-part="${part}"]`) ? sc : (sc ?? document).querySelector(`[data-helix-part="${part}"]`);
      const el = svg ? slot?.querySelector('svg') : slot;
      if (!el) return false;
      el.setAttribute('data-figma-measure', '');
      return true;
    }, { part: p.part, scope, svg: !!p.svg });
    if (!found) continue;
    const props: Record<string, string> = { ...(kinds.box ? BOX : {}), ...(kinds.icon ? ICON : {}), ...(kinds.type ? TYPE : {}) };
    const entry: Record<string, Measured | string> = {};
    for (const [figmaProp, cssProp0] of Object.entries(props)) {
      // Figma's itemSpacing is the gap along the auto-layout direction
      const cssProp = cssProp0 === 'gap'
        ? (await page.evaluate(() => getComputedStyle(document.querySelector('[data-figma-measure]')!).flexDirection)).startsWith('column') ? 'row-gap' : 'column-gap'
        : cssProp0;
      const raw = await page.evaluate(cp => getComputedStyle(document.querySelector('[data-figma-measure]')!).getPropertyValue(cp), cssProp);
      const value = cssProp === 'font-family' ? raw.split(',')[0]!.replace(/["']/g, '').trim()
        : cssProp === 'font-weight' ? Number(raw)
        : /px$/.test(raw) ? Math.round(parseFloat(raw) * 100) / 100 : raw === 'normal' ? 0 : raw;
      if (figmaProp === 'height' && kinds.box) {
        // Only a height the CSS SETS is a spec; a content-driven height (a Card) isn't compared.
        if (!(await declaredVar(page, cdp, 'height')) && !(await declaredVar(page, cdp, 'min-height'))) continue;
      }
      if (typeof value === 'number' && value === 0 && figmaProp !== 'fontWeight') continue; // nothing to bind
      let v = await declaredVar(page, cdp, cssProp);
      if (!v && figmaProp in TYPE) {
        // Inherited: the font is often set on the control (button), not the label inside it — climb until a
        // declaration sets it, then put the marker back.
        for (let up = 1; up <= 8 && !v; up++) {
          const moved = await page.evaluate(n => {
            const el = document.querySelector('[data-figma-measure]')!;
            let a: Element | null = el; for (let i = 0; i < n; i++) a = a?.parentElement ?? null;
            if (!a) return false;
            el.setAttribute('data-figma-origin', ''); el.removeAttribute('data-figma-measure'); a.setAttribute('data-figma-measure', '');
            return true;
          }, up);
          if (!moved) break;
          v = await declaredVar(page, cdp, cssProp);
          await page.evaluate(() => {
            document.querySelector('[data-figma-measure]')?.removeAttribute('data-figma-measure');
            const o = document.querySelector('[data-figma-origin]')!; o.removeAttribute('data-figma-origin'); o.setAttribute('data-figma-measure', '');
          });
        }
      }
      const chain = v ? tokenChain(v) : [];
      entry[figmaProp] = { value, token: chain[0] ?? null, figma: figmaTarget(chain, kinds.type && figmaProp in TYPE ? 'textStyle' : 'variable') };
    }
    if (kinds.type) {
      // The weight decides between two styles of the same size (MenuItem selected: regular's size, medium's weight)
      const fw = entry.fontWeight;
      const style = (typeof fw === 'object' && fw.figma) || Object.values(entry).map(e => (typeof e === 'object' ? e.figma : null)).find(Boolean);
      if (style) entry.textStyle = style; // the named Text Style the layer must use
    }
    out[layer] = entry;
  }
  return out;
}


/** Opens a story with these args. Not through the URL: Storybook drops a URL arg whose type it doesn't know (a native
 *  attribute like Button's `disabled`, a ReactNode), silently — the disabled variants were measured as enabled ones. */
export async function openStory(page: Page, url: string, storyId: string, args: Record<string, string | boolean>) {
  await page.goto(`${url}/iframe.html?viewMode=story&id=${storyId}`);
  await page.waitForFunction(() => (window as any).__STORYBOOK_PREVIEW__?.currentRender?.phase === 'completed' || (window as any).__STORYBOOK_PREVIEW__?.currentRender?.phase === 'played' || (window as any).__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished');
  if (!Object.keys(args).length) return;
  await page.evaluate(({ storyId, args }) => new Promise<void>(done => {
    const channel = (window as any).__STORYBOOK_PREVIEW__.channel;
    channel.once('storyRendered', () => { channel.once('storyRendered', () => done()); channel.emit('forceRemount', { storyId }); });
    channel.emit('updateStoryArgs', { storyId, updatedArgs: args });
  }), { storyId, args });
}

/** Every variant × state the spec measures, in order, after the standard's variant rules
 *  (contracts/figma-conversion.json → variants) — shared with pnpm figma:blueprint, so both visit the same combos. */
export function visits(name: string, spec: Spec) {
  const STD = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../contracts/figma-conversion.json'), 'utf8'));
  // every size and state (owner's decision 2026-10-21); a loading Button/IconButton is disabled in code → default, enabled only
  const loadingDisables = ((STD.variants?.loadingDisables ?? []) as string[]).includes(name);
  const combos = Object.entries(spec.axes).reduce<Record<string, string>[]>((acc, [k, vals]) => acc.flatMap(a => vals.map(v => ({ ...a, [k]: v }))), [{}])
    .filter(v => !(loadingDisables && v.isLoading === 'true' && (v.disabled === 'true' || v.invalid === 'true')));
  const out: { v: Record<string, string>; state: State; storyId: string; args: Record<string, string | boolean>; scopeSel: string | null; vScoped: Spec; variantName: string; layoutKey: string; first: boolean }[] = [];
  for (const v of combos) for (const state of spec.states) {
    if (spec.skip?.(v, state)) continue;
    // the standard's variant rules: disabled only at state=default and valid; a secondary toggle only at state=default
    if (v.disabled === 'true' && (state !== 'default' || v.invalid === 'true')) continue;
    if (loadingDisables && v.isLoading === 'true' && state !== 'default') continue;
    const loc = spec.locate ? spec.locate(v, state) : undefined;
    if (loc === null) continue; // combo not shown in any story
    const args = loc ? {} : spec.args(v, state);
    const storyId = loc?.story ?? spec.storyFor?.[state] ?? spec.storyOf?.(v) ?? spec.story;
    const scopeSel = loc?.scope ?? (spec.scope ? spec.scope(v) : null);
    const vScoped = loc ? { ...spec, scope: () => loc.scope } : spec;
    const variantName = [...Object.entries(v).map(([k, x]) => `${k}=${x}`), ...(spec.states.length > 1 ? [`state=${state}`] : [])].join(', ');
    const layoutKey = spec.layoutPerState ? variantName : Object.entries(v).map(([k, x]) => `${k}=${x}`).join(', ');
    out.push({ v, state, storyId, args, scopeSel, vScoped, variantName, layoutKey, first: spec.layoutPerState || state === spec.states[0] });
  }
  return out;
}

async function main() {
  const name = process.argv[2];
  const spec = name ? SPECS[name] : undefined;
  if (!spec) { console.error(`Usage: pnpm figma:expected <${Object.keys(SPECS).join('|')}>`); process.exit(1); }
  const url = process.env.STORYBOOK_URL ?? 'http://localhost:6006';
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); // another installed browser than Playwright's own
  const page = await browser.newPage();
  await page.addInitScript(fixToday, FIXED_TODAY);
  const colors: Record<string, { light: unknown; dark: unknown }> = {};
  const layout: Record<string, unknown> = {};
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const STD = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../contracts/figma-conversion.json'), 'utf8'));
  const contractFile = path.resolve(import.meta.dirname, `../../contracts/components/${name}.json`);
  for (const { v, state, storyId, args, scopeSel, vScoped, variantName, layoutKey } of visits(name, spec)) {
    await openStory(page, url, storyId, args);
    await page.waitForSelector(scopeSel ?? `[data-helix-part="${spec.target}"]`, { state: 'attached' });
    colors[variantName] = { light: await measure(page, vScoped, v, state, 'light'), dark: await measure(page, vScoped, v, state, 'dark') };
    // Layout doesn't change by state or theme: measured once per variant, at its first state, light.
    if (!(layoutKey in layout) && (spec.layoutPerState || state === spec.states[0])) {
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
      await page.mouse.move(0, 0);
      await page.mouse.up();
      await page.waitForTimeout(200);
      // CSS.enable only reports stylesheets parsed after it: re-enable on each new page.
      await cdp.send('CSS.disable').catch(() => {}); await cdp.send('CSS.enable');
      layout[layoutKey] = await measureLayout(page, cdp, vScoped, scopeSel);
    }
  }
  await browser.close();
  const out = path.resolve(__dirname, '../../.ai/figma-expected', `${name}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // list-delegated (contracts/figma-conversion.json → listCount.owner): list props this component hands to another Helix
  // component, which owns the count — audit check 12 wants an exposed instance of it and no count property here
  const contract = fs.existsSync(contractFile) ? JSON.parse(fs.readFileSync(contractFile, 'utf8')) : {};
  setComponent(name, contract);
  const delegates = Object.fromEntries(((contract.props ?? []) as { name: string }[]).filter(p => ((STD.listCount?.props ?? []) as string[]).includes(p.name)).map(p => [p.name, delegateOf(p.name)]).filter(([, to]) => to));
  fs.writeFileSync(out, JSON.stringify({ $comment: `Generated by pnpm figma:expected ${name} from Storybook computed styles — do not hand-edit.`, states: spec.states, ...(spec.borderOutsideLayout ? { borderOutsideLayout: spec.borderOutsideLayout } : {}), ...(Object.keys(delegates).length ? { delegates } : {}), colors, layout }, null, 2) + '\n');
  const props = Object.values(layout).flatMap(l => Object.values(l as object).flatMap(e => Object.values(e as object))).filter(x => typeof x === 'object');
  console.log(`✅ ${path.relative(process.cwd(), out)} — ${Object.keys(colors).length} variants × light/dark colors; ${props.length} layout values (${props.filter((x: any) => x.token).length} from a token)`);
}
// Run as a command (pnpm figma:expected), not when pnpm figma:blueprint imports the specs.
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();

// Chart's Figma variants (347): every type at 2–12 categories × 1–6 series (the donut: one series, its categories in the
// legend), plus hover once per type at its story's counts. Sample data is fixed, so a picture only changes with its code.
function chartCombos(): ImageCombo[] {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const sources = ['Search', 'Direct', 'Social', 'Referral', 'Email', 'Ads', 'Partners', 'Events', 'Video', 'Podcast', 'Print', 'Other'];
  const names = ['Series 1', 'Series 2', 'Series 3', 'Series 4', 'Series 5', 'Series 6'];
  const value = (c: number, s: number) => 20 + ((c * 37 + s * 53 + c * s * 11) % 60);
  const one = (variant: string, cats: number, series: number, state: string): ImageCombo => {
    const donut = variant === 'donut';
    const categories = (donut ? sources : months).slice(0, cats);
    const data = Array.from({ length: donut ? 1 : series }, (_, s) => ({ name: donut ? 'Visits' : names[s]!, data: categories.map((_, c) => value(c, s)) }));
    return { props: { variant, categories: String(cats), series: String(donut ? 1 : series), state },
      args: { variant, categories, series: data, label: 'Chart', height: 280 },
      rows: donut ? { axis: 'categories', names: categories } : { axis: 'series', names: data.map(d => d.name) } };
  };
  const out: ImageCombo[] = [];
  for (const variant of ['line', 'area', 'bar', 'stacked-bar', 'donut', 'timeline']) {
    for (let c = 2; c <= 12; c++) for (let s = 1; s <= (variant === 'donut' ? 1 : 6); s++) out.push(one(variant, c, s, 'default'));
    out.push(one(variant, variant === 'donut' ? 4 : 6, variant === 'bar' ? 2 : variant === 'stacked-bar' ? 3 : 1, 'hover'));
  }
  return out;
}
