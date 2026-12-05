# ADR-025 — Combobox: a text field that filters Menu's listbox

**Date:** 2026-12-05
**Status:** Accepted
**Deciders:** Helix DS owner (preview signed off 2026-12-05)

## Context

`Select` picks one value from a list, but it can't search: its own contract sends "large option catalogs with search"
to a `Combobox` that didn't exist. The first real need was Storybook's Data/Usage picker (33 components). It was
built on `Input` + a native `<datalist>`, but every browser draws the datalist itself, Safari draws it as a popover to
the side of the field, and none of it can be styled or placed. There is no native HTML element with an acceptable,
stylable searchable dropdown, so per CLAUDE.md rule 4 the primitive choice is recorded here.

## Decision

**Combobox = Select's field and Menu's listbox (ADR-013), with a real `<input>` as the trigger.** It is the WAI-ARIA
*editable combobox with list autocomplete* (`role="combobox"`, `aria-autocomplete="list"`).

1. **Same field as Select.** Same label / description / error anatomy, same 32px height (`semantic.size.m`, one size
   like every form field, no `size` prop), same 320px width or `fullWidth`, and **Select's tokens**
   (`--helix-select-*`) — it is the same field, so it shares them on purpose, as MultiSelect does (ADR-019), instead
   of a parallel `combobox.*` set kept in lockstep.
2. **A search icon is always there, at the start.** It tells the user they can type; it isn't a prop. The chevron
   stays at the end and flips while open, as in Select.
3. **The trigger is a native `<input>`, and real focus stays on it.** Typing filters the options (case-insensitive,
   "contains" on the label) and opens the list; `aria-activedescendant` points at the highlighted option, exactly like
   Select. The highlight starts on the first match.
4. **The list is Helix's Menu, always below the field.** No new popup: Menu's portal, its positioning (below, never
   flipped) and its 32px rows. When nothing matches, Menu shows one disabled row, "No results".
5. **Opening from a chosen value shows every option.** The filter applies only once the user types. On focus the
   field's text is selected, so typing replaces it.
6. **Leaving never keeps half-typed text.** Escape, Tab or a click outside closes the list and puts the chosen
   option's label back (or empties the field if nothing is chosen). A value is only ever an option from the list —
   free text is not a value (that would be an Input).
7. **Form participation like Select:** an invisible native input carries `name` / `required`.

## Consequences

- A visual change to Select's field tokens changes Combobox too — intended.
- Matching is "contains" on the visible label only; grouped options, async loading, multi-select and free-text values
  are out of scope. Each would need its own decision.
- "No results" is a fixed English string for now, like the rest of Helix's built-in text.
- Menu stays the one popup-list primitive ADR-013 set it up to be; Combobox only adds keyboard handling on an
  `<input>` instead of a `<button>`.
