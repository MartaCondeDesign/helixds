# Helix DS — Canonical Prop Vocabulary

The `verify:props` script rejects any prop name in the "Never" column found in `packages/**/*.tsx`.

## Core variants + sizes

| ✅ Canonical | ❌ Anti-synonyms         | Notes                                           |
|-------------|------------------------|-------------------------------------------------|
| `variant`   | `type`, `kind`, `mode` | Visual style selector (primary/secondary/etc.)  |
| `size`      | `scale`, `sz`          | Size selector: `xs` `s` `m` `l` `xl`           |
| `weight`    | `fontWeight`           | Typography weight                               |

## Boolean states

| ✅ Canonical | ❌ Anti-synonyms                   | Notes                                              |
|-------------|----------------------------------|---------------------------------------------------|
| `isLoading` | `loading`, `pending`, `isPending`, `busy` | Authored loading state — `is`-prefixed, the name agents reach for (ADR-004 › Naming) |
| `disabled`  | `isDisabled`, `readonly`         | Native + authored disabled state                  |
| `current`   | `active`, `isActive`, `selected` | Navigation/tab current item                       |
| `expanded`  | `isExpanded`, `open`, `isOpen`   | Disclosure open state                             |
| `checked`   | `isChecked`, `selected`          | Checkbox/radio selected state                     |
| `invalid`   | `hasError`, `isError`, `error`   | Form field validation failure state               |
| `required`  | `isRequired`                     | Form field required state                         |

## Naming variants

| ✅ Canonical | ❌ Anti-synonyms                   | Notes                                              |
|-------------|----------------------------------|---------------------------------------------------|
| `danger`    | `error`, `destructive`, `delete` | Red variant for destructive actions               |
| `success`   | `positive`, `ok`, `valid`        | Green variant for confirmation                    |
| `warning`   | `caution`, `alert`               | Amber variant for warnings                        |
| `info`      | `information`, `tip`, `note`     | Blue variant for informational                    |
| `neutral`   | `default`, `muted`, `subtle`     | Gray/neutral variant                              |

## Event handlers

| ✅ Canonical | ❌ Anti-synonyms                   | Notes                                              |
|-------------|----------------------------------|---------------------------------------------------|
| `onClick`   | `onPress`, `onTap`, `onAction`   | Primary action — React's own handler, the name agents reach for (ADR-004 › Naming) |
| `onChange`  | `onValueChange`, `onUpdate`      | Value change handler                              |
| `onFocus`   | `onFocused`                      | Focus event                                       |
| `onBlur`    | `onBlurred`                      | Blur event                                        |
| `onDismiss` | `onClose`, `onCancel`            | Dismissal/close action                            |

## Content + layout

| ✅ Canonical | ❌ Anti-synonyms                   | Notes                                              |
|-------------|----------------------------------|---------------------------------------------------|
| `label`     | `title`, `name`, `text`          | Visible or accessible label                       |
| `description`| `subtitle`, `hint`, `helper`   | Supporting text under label                       |
| `placeholder`| `hintText`, `ghostText`        | Empty-state hint text                             |
| `icon`      | `leftIcon`, `startIcon`, `leadingIcon`  | Leading icon — a Tabler icon component passed by reference (e.g. `IconPlus`), not a pre-instantiated element or string |
| `iconEnd`   | `rightIcon`, `endIcon`, `trailingIcon`  | Trailing icon — same reference convention as `icon`  |
| `labelEnd`  | `meta`, `suffix`, `trailingText`, `rightText`, `secondaryText` | Short secondary text aligned to the end of an option (a value, a count, a percentage) — same `End` convention as `iconEnd` |
| `children`  | `content`, `body`, `slot`        | React children slot                               |
| `options`   | `items`, `choices`, `list`       | The items a group, select or menu draws — an array of `{ value, label }`, or of `{ icon, label, onClick }` when each item is an action (FAB's speed dial, owner 2026-12-20; `actions` is a slot, PageHeader's). In Figma: a VARIANT `options` = how many (2…7), `list-count` rule in contracts/figma-conversion.json |

## Width + alignment

| ✅ Canonical | ❌ Anti-synonyms                   | Notes                                              |
|-------------|----------------------------------|---------------------------------------------------|
| `fullWidth`  | `block`, `fluid`, `stretch`     | 100% width behavior                               |
| `align`      | `textAlign`, `justifyContent`   | Content alignment within component                |

## Value bounds

| ✅ Canonical | ❌ Anti-synonyms                   | Notes                                              |
|-------------|----------------------------------|---------------------------------------------------|
| `min`       | `minDate`, `minValue`, `from`, `earliest` | Earliest (or smallest) value the user can pick — same name as the native `<input>` attribute (owner 2026-12-16, DatePicker) |
| `max`       | `maxDate`, `maxValue`, `until`, `latest`  | Latest (or largest) value the user can pick — same name as the native `<input>` attribute (owner 2026-12-16, DatePicker) |
| `maxVisible` | `limit`, `maxItems`, `maxCount`  | How many items show before the rest collapse into a "+N" — never `max`, which is a value the user picks (owner 2026-12-20, AvatarGroup) |
| `range`     | `isRange`, `selectionMode`, `isRangePicker` | Boolean: the value is a `{ start, end }` span instead of one value (Calendar) |

## Reserved names

A Helix prop never takes a name that the browser or React already owns, unless it means exactly that and goes
straight to the element. Otherwise two things compete for one name: React keeps `key`, the browser shows a tooltip
for `title` or stops rendering for `hidden`, whatever the component meant (from Spectacular's prop-naming guide,
owner 2026-12-20). `pnpm verify:contract` fails on a contract that breaks a row below.

| Names | Allowed | Why |
|-------|---------|-----|
| `key`, `ref` | Never as a contract prop | React uses them, so they never reach the component |
| `title`, `hidden`, `role`, `style`, `class`, `slot`, `tabIndex`, `tabindex`, `lang`, `dir`, `part`, `popover`, `inert`, `contentEditable`, `draggable`, `spellCheck`, `translate` | Never as a contract prop | Global HTML attributes: the browser acts on them whatever the component meant |
| `aria-label`, `aria-labelledby` | Never as a contract prop | The accessible name comes from `label` (see Content + layout), so a second one would compete with it |
| `id`, `className`, `aria-*` (any other) | Only with their HTML meaning, passed to the element | Same meaning as in HTML, so nothing competes (`id` on a field, `aria-describedby` on Checkbox today) |

## Anatomy size values

Always use the short single-letter scale:

| ✅ Use | ❌ Never   |
|--------|-----------|
| `xs`   | `xsmall`, `extra-small`, `tiny` |
| `s`    | `sm`, `small` |
| `m`    | `md`, `medium`, `base`, `default` |
| `l`    | `lg`, `large` |
| `xl`   | `xlarge`, `extra-large` |
| `2xl`  | `xxl`, `2xl` (ok in tokens, not in props) |

Prop *type* classification (boolean, variant/enum, text, icon reference, event handler, nested content)
and how each converts into a Figma component property live in `.ai/skills/components-to-figma.md` →
"Prop taxonomy" — that's process/build documentation, not naming vocabulary, so it stays out of this file.
