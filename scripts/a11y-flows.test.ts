/**
 * Tests the tests, as arXiv 2612.02028 did: one form that does everything right, then the same form with one
 * barrier planted at a time. `checkFormFlow` must pass the good one and catch every barrier, or a keyboard
 * user could get stuck on a page that comes out green. Plain HTML, no Storybook: `pnpm test:a11y-flows` (~10 s).
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, type Browser } from 'playwright';
import { checkFormFlow, type FlowCheck } from './a11y-flows-lib.ts';

// The good form: validation on submit, focus to the first invalid field, every message linked, a submit
// button that keeps focus while it runs (aria-disabled), and a confirmation that takes focus.
const good = (opts: { prefill?: boolean } = {}) => `<!doctype html><html><body>
<form id="f" novalidate>
  <label for="name">Name</label><input id="name" ${opts.prefill ? 'value="Ana"' : ''}>
  <p id="name-err" hidden></p>
  <label for="email">Email</label><input id="email" type="email" ${opts.prefill ? 'value="a@b.co"' : ''}>
  <p id="email-err" hidden></p>
  <label><input type="checkbox" id="terms" ${opts.prefill ? 'checked' : ''}> I agree</label>
  <p id="terms-err" hidden></p>
  <button type="submit" id="go">Send</button>
</form>
<h1 id="done" tabindex="-1" hidden>Sent</h1>
<script>
const f = document.getElementById('f');
const fields = [['name', v => v.value ? '' : 'Name is required'], ['email', v => v.value.includes('@') ? '' : 'Enter an email'], ['terms', v => v.checked ? '' : 'Accept the terms']];
window.render = (el, msg) => {
  const err = document.getElementById(el.id + '-err');
  err.textContent = msg; err.hidden = !msg;
  if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', err.id); }
  else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
};
window.focusFirst = () => f.querySelector('[aria-invalid="true"]').focus();
window.busy = btn => { btn.setAttribute('aria-disabled', 'true'); };
window.done = () => { f.hidden = true; const h = document.getElementById('done'); h.hidden = false; h.focus(); };
f.addEventListener('submit', e => {
  e.preventDefault();
  let bad = false;
  for (const [id, rule] of fields) { const el = document.getElementById(id); const msg = rule(el); window.render(el, msg); bad ||= !!msg; }
  if (bad) return window.focusFirst();
  window.busy(document.getElementById('go'));
  setTimeout(window.done, 300);
});
</script></body></html>`;

// Each barrier is the good form plus one line of sabotage, the kind an agent's edit can slip in.
const BARRIERS: { name: string; catches: FlowCheck; html: string }[] = [
  { name: 'a field taken out of the Tab order (tabindex=-1)', catches: 'reach',
    html: good().replace('<input id="email" type="email" ', '<input id="email" type="email" tabindex="-1" ') },
  { name: 'a field that eats Tab (keyboard trap)', catches: 'reach',
    html: good().replace('</script>', `document.getElementById('name').addEventListener('keydown', e => { if (e.key === 'Tab') e.preventDefault(); });</script>`) },
  { name: 'a submit that is a <div> with a click handler', catches: 'reach',
    html: good().replace('<button type="submit" id="go">Send</button>', '<div id="go" onclick="f.requestSubmit()">Send</div>') },
  { name: 'focus left on the submit button after a failed submit', catches: 'focus-error',
    html: good().replace('if (bad) return window.focusFirst();', 'if (bad) return;') },
  { name: 'an error message not linked to its field', catches: 'error-linked',
    html: good().replace("el.setAttribute('aria-describedby', err.id);", '') },
  { name: 'aria-describedby pointing at an id that does not exist', catches: 'error-linked',
    html: good().replace("el.setAttribute('aria-describedby', err.id);", "el.setAttribute('aria-describedby', el.id + '-error');") },
  { name: 'a submit button set to native disabled while it runs', catches: 'focus-kept',
    html: good({ prefill: true }).replace("btn.setAttribute('aria-disabled', 'true');", 'btn.disabled = true;') },
  { name: 'a confirmation that appears in silence', catches: 'focus-kept',
    html: good({ prefill: true }).replace('h.hidden = false; h.focus();', 'h.hidden = false; document.activeElement.blur();') },
];

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function run(html: string) {
  const page = await browser.newPage();
  await page.setContent(html);
  const result = await checkFormFlow(page, { settleMs: 150, doneMs: 600 });
  await page.close();
  return result;
}

test('the good form passes, empty and filled in', async () => {
  for (const html of [good(), good({ prefill: true })]) {
    const r = await run(html);
    assert.deepEqual(r.issues, [], JSON.stringify(r.issues));
  }
});

for (const b of BARRIERS) {
  test(`catches ${b.name}`, async () => {
    const r = await run(b.html);
    assert.ok(r.issues.some(i => i.check === b.catches), `expected a "${b.catches}" issue, got ${JSON.stringify(r.issues)}`);
  });
}

test('catches every field announcing its own error at once (role=alert on each message)', async () => {
  const html = good().replace("err.textContent = msg; err.hidden = !msg;", "err.setAttribute('role', 'alert'); err.textContent = msg; err.hidden = !msg;");
  const r = await run(html);
  assert.equal(r.announcements, 3);
  assert.ok(r.issues.some(i => i.check === 'one-voice'), JSON.stringify(r.issues));
});

test('one announcement (a form-level message) is fine', async () => {
  const html = good().replace('<button type="submit"', '<p role="alert" id="sum"></p><button type="submit"')
    .replace('if (bad) return window.focusFirst();', "if (bad) { document.getElementById('sum').textContent = 'Fix the errors'; return window.focusFirst(); }");
  const r = await run(html);
  assert.equal(r.announcements, 1);
  assert.deepEqual(r.issues, []);
});

test('catches a group whose error is linked on the fieldset only', async () => {
  const html = `<!doctype html><html><body><form novalidate>
    <fieldset role="radiogroup" aria-describedby="g-err"><legend>Plan</legend>
      <label><input type="radio" name="plan" aria-invalid="true"> Free</label>
      <label><input type="radio" name="plan" aria-invalid="true"> Pro</label>
    </fieldset><p id="g-err">Choose a plan</p>
    <button type="submit">Send</button></form>
    <script>document.querySelector('form').addEventListener('submit', e => { e.preventDefault(); document.querySelector('input').focus(); });</script></body></html>`;
  const r = await run(html);
  assert.ok(r.issues.some(i => i.check === 'error-linked'), JSON.stringify(r.issues));
});

// An ARIA radio group (SegmentedControl) has one Tab stop: only the checked radio is tabbable (roving tabindex).
const segmented = (tabbable: string) => good({ prefill: true }).replace('<button type="submit" id="go">',
  `<div role="radiogroup" aria-label="Theme">
    <button type="button" role="radio" aria-checked="true" tabindex="${tabbable}">Light</button>
    <button type="button" role="radio" aria-checked="false" tabindex="-1">Dark</button>
  </div><button type="submit" id="go">`);

test('an ARIA radio group with roving tabindex is one stop, not a skipped radio', async () => {
  const r = await run(segmented('0'));
  assert.deepEqual(r.issues, []);
});

test('catches an ARIA radio group with no tabbable radio', async () => {
  const r = await run(segmented('-1'));
  assert.ok(r.issues.some(i => i.check === 'reach'), JSON.stringify(r.issues));
});
