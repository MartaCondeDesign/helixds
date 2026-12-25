/**
 * What a keyboard user lives through when a form is sent: the check axe can't do. A form can pass every scanner
 * and still be impossible to finish with the keyboard (arXiv 2612.02028, Thapa 2026), so this drives the page
 * with the real keyboard, sends the form empty, and looks at what happens next. Used by `pnpm a11y:flows`
 * (every Storybook story that renders a <form>) and tested on planted barriers by `pnpm test:a11y-flows`.
 * The rules are .ai/maps/patterns/form-validation.md.
 *
 *   reach        Tab from the top reaches every visible, enabled control of the form, and its submit button,
 *                and never gets stuck (a field that eats Tab is a keyboard trap, WCAG 2.1.2)        2.1.1 · 2.1.2
 *   focus-error  sent empty, focus moves to the first invalid field or to an error summary, never stays
 *                on the submit button                                                               3.3.1 · 2.4.3
 *   error-linked every aria-invalid field has a non-empty message linked by aria-describedby on itself
 *                (a radio or checkbox too, not only its group's fieldset)                             3.3.1 · 1.3.1
 *   focus-kept   if the form goes through instead (nothing to validate), focus never falls to <body>
 *                while it runs or when it's done                                                         2.4.3
 *   one-voice    at most one live announcement fires on submit (role=alert / aria-live): more than one and
 *                screen readers talk over themselves. Field errors are not live regions: focus brings them.  4.1.3
 */
import type { Page } from 'playwright';

export type FlowCheck = 'reach' | 'focus-error' | 'error-linked' | 'focus-kept' | 'one-voice';
export type FlowIssue = { check: FlowCheck; detail: string };
export type FlowResult = { issues: FlowIssue[]; announcements: number; tabStops: number; advisories: string[] };

const describe = `(el) => {
  if (!el || el === document.body) return '<body>';
  const name = (el.labels && el.labels[0] && el.labels[0].textContent) || el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || '';
  return '<' + el.tagName.toLowerCase() + (el.getAttribute('role') ? ' role="' + el.getAttribute('role') + '"' : '') + '> "' + name.trim().replace(/\\s+/g, ' ').slice(0, 40) + '"';
}`;

/** Run every check on the first <form> of the page, from a fresh load. Leaves the page in its sent state. */
export async function checkFormFlow(page: Page, opts: { maxTabs?: number; settleMs?: number; doneMs?: number } = {}): Promise<FlowResult> {
  const maxTabs = opts.maxTabs ?? 80, settleMs = opts.settleMs ?? 500, doneMs = opts.doneMs ?? 3000;
  const issues: FlowIssue[] = [];
  const advisories: string[] = [];
  // tsx (esbuild keepNames) wraps named functions in __name(); the page has no such helper.
  await page.evaluate('window.__name = window.__name || (f => f)');

  // Every control a person could fill in, marked so Tab can tick them off.
  const controls: string[] = await page.evaluate(() => {
    const form = document.querySelector('form');
    if (!form) return [];
    const sel = 'input:not([type="hidden"]), select, textarea, button, [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"], [contenteditable="true"]';
    return [...form.querySelectorAll<HTMLElement>(sel)].flatMap((el, i) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const hidden = s.visibility === 'hidden' || s.display === 'none' || !!el.closest('[hidden], [inert], [aria-hidden="true"]');
      // A visually hidden native input (Checkbox, Radio) is drawn by its label: it still counts.
      const drawn = r.width > 0 && r.height > 0 || !!el.closest('label');
      if (hidden || !drawn || (el as HTMLInputElement).disabled) return [];
      el.dataset.flowId = String(i);
      // An ARIA radio group (SegmentedControl) has one stop too: roving tabindex, arrows move inside it.
      const group = el.getAttribute('role') === 'radio' ? el.closest<HTMLElement>('[role="radiogroup"]') : null;
      if (group) {
        group.dataset.flowGroup ??= String(i);
        el.dataset.flowId = `radiogroup:${group.dataset.flowGroup}`;
        return [el.dataset.flowId];
      }
      // Radios: one stop per group, as the keyboard has it (arrows move inside the group).
      const radio = el as HTMLInputElement;
      return [radio.type === 'radio' && radio.name ? `radio:${radio.name}` : String(i)];
    }).filter((v, i, a) => a.indexOf(v) === i);
  });
  if (!controls.length) return { issues: [{ check: 'reach', detail: 'no <form> with controls on the page' }], announcements: 0, tabStops: 0, advisories };

  // ── reach: Tab from the top of the document until the submit button, ticking off controls ──
  await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.getSelection()?.removeAllRanges(); });
  await page.mouse.click(1, 1).catch(() => {});
  const reached = new Set<string>();
  let submitReached = false, last = '', stuck = 0, tabStops = 0;
  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab');
    tabStops++;
    const now = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      const input = el as HTMLInputElement | null;
      const id = el?.dataset?.flowId ? (input?.type === 'radio' && input.name ? `radio:${input.name}` : el.dataset.flowId) : null;
      const submit = !!el && !!el.closest('form') && (el as HTMLButtonElement).type === 'submit';
      return { id, submit, key: el ? (el.dataset?.flowId ?? el.tagName + (el.textContent ?? '').slice(0, 20)) : 'none' };
    });
    if (now.id) reached.add(now.id);
    if (now.submit) { submitReached = true; break; }
    stuck = now.key === last ? stuck + 1 : 0;
    last = now.key;
    if (stuck >= 3) {
      issues.push({ check: 'reach', detail: `keyboard trap: Tab stays on ${await page.evaluate(`(${describe})(document.activeElement)`)}` });
      break;
    }
  }
  if (!submitReached && !issues.length) issues.push({ check: 'reach', detail: `Tab never reaches the submit button (${maxTabs} presses)` });
  const missed = controls.filter(c => !reached.has(c));
  const submitIds = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('form [data-flow-id]')].filter(el => (el as HTMLButtonElement).type === 'submit').map(el => el.dataset.flowId!));
  for (const id of missed) {
    if (submitIds.includes(id)) continue;
    if (!submitReached) break; // already reported: everything after the trap is unreachable
    const what = await page.evaluate(([id, d]) => {
      const name = id.startsWith('radio:') ? `input[type=radio][name="${CSS.escape(id.slice(6))}"]` : `[data-flow-id="${id}"]`;
      return new Function('el', `return (${d})(el)`)(document.querySelector(name));
    }, [id, describe] as const);
    issues.push({ check: 'reach', detail: `Tab skips ${what}` });
  }
  if (!submitReached) return { issues, announcements: 0, tabStops, advisories };

  // ── send it empty, with Enter on the submit button, counting what gets announced ──
  await page.evaluate(() => {
    const w = window as unknown as { __flowLive: Set<Element> };
    w.__flowLive = new Set();
    const live = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest('[role="alert"], [role="status"], [aria-live]:not([aria-live="off"]), output');
    new MutationObserver(ms => {
      for (const m of ms) {
        const nodes = m.type === 'characterData' ? [m.target] : [...m.addedNodes];
        for (const n of nodes) { const region = live(n); if (region && region.textContent?.trim()) w.__flowLive.add(region); }
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const submit = await page.evaluate(`(${describe})(document.activeElement)`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(settleMs);

  const after = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const invalid = [...document.querySelectorAll<HTMLElement>('[aria-invalid="true"]')];
    const text = (ids: string | null) => (ids ?? '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim();
    const name = (e: HTMLElement) => ((e as HTMLInputElement).labels?.[0]?.textContent || e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    // A summary: a region holding links to the invalid fields (GOV.UK style).
    const summary = !!el && el !== document.body && !!el.querySelector?.('a[href^="#"]') && invalid.some(f => f.id && el.querySelector(`a[href="#${CSS.escape(f.id)}"]`));
    return {
      onBody: !el || el === document.body,
      onSubmit: !!el && (el as HTMLButtonElement).type === 'submit',
      onInvalid: !!el && (el.getAttribute('aria-invalid') === 'true' || !!el.closest('[aria-invalid="true"]')),
      summary,
      invalid: invalid.map(f => {
        // A radio's message can sit on its group (fieldset / radiogroup) — accepted, but flagged as advisory.
        const group = f.closest<HTMLElement>('fieldset, [role="radiogroup"], [role="group"]');
        return { name: name(f), own: text(f.getAttribute('aria-describedby')), group: group ? text(group.getAttribute('aria-describedby')) : '', radio: (f as HTMLInputElement).type === 'radio' };
      }),
      live: (window as unknown as { __flowLive: Set<Element> }).__flowLive.size,
    };
  });

  if (after.invalid.length) {
    if (!after.onInvalid && !after.summary)
      issues.push({ check: 'focus-error', detail: `sent empty: ${after.invalid.length} field(s) invalid, but focus is on ${after.onSubmit ? `the submit button ${submit}` : after.onBody ? '<body>' : await page.evaluate(`(${describe})(document.activeElement)`)}, not on the first invalid field or an error summary` });
    for (const f of after.invalid) {
      if (f.own) continue;
      if (f.group) { issues.push({ check: 'error-linked', detail: `"${f.name}": its group's message is linked on the fieldset only, not on the option itself (many screen readers never read a fieldset's description)` }); continue; }
      issues.push({ check: 'error-linked', detail: `"${f.name}" is aria-invalid but no message is linked by aria-describedby` });
    }
  } else {
    // Nothing invalid: the form went through. Focus has to stay somewhere meaningful while it runs and after.
    if (after.onBody) issues.push({ check: 'focus-kept', detail: `sent: focus fell to <body> while it runs (a submit button set to native disabled?)` });
    await page.waitForTimeout(doneMs);
    const done = await page.evaluate(() => document.activeElement === document.body || !document.activeElement);
    if (done && !after.onBody) issues.push({ check: 'focus-kept', detail: 'sent: when it finished, focus fell to <body>: the result is not announced' });
  }
  if (after.live > 1) issues.push({ check: 'one-voice', detail: `${after.live} live announcements at once on submit: screen readers talk over themselves (one error summary or one focus move says it once)` });

  return { issues, announcements: after.live, tabStops, advisories };
}
