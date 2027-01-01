// Round 16685 (lane w17): the volume-step chips say the step they set, and keep the keyboard on the chip you pressed.
// The "Volume steps" row's chips (1, 5, 10, 20) change how far one key press, swipe or scroll moves the volume, and the press
// said nothing at all: measured on the base, pressing 10 then 20 left every live region untouched, with no note and no toast.
// The row's hint (#volStepHint297) is a plain hint with no live region, so it could not have spoken either. On top of the
// silence the press rebuilds the chip box, so the button that had the keyboard is thrown away and focus falls to the page body -
// the next Tab starts again from the top. The app's other step rows answer: the double-tap skip row names every step it
// allows, the grid row toasts "Grid: Thirds", and the auto-dim chips next door say "Auto-dim: 30 s".
//
// The pin carries the fix's own promise and what it must not break: the chip becomes the pressed one, the store takes the
// value, the app says the step once, and focus is still on that chip afterwards.
// GUARD-BUDGET: 120 s - measured 32 s on this box: one boot pair from the harness, one link boot so the controls card
// renders, three chip presses with a 700 ms wait each.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const state = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    let step = null;
    try { step = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').volStep297; } catch (e) {}
    const chips = [...document.querySelectorAll('#volStepChips297 button')].map((b) => ({ label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }));
    const ae = document.activeElement;
    return {
      toast: t ? (t.textContent || '').trim() : '', step, chips,
      focus: ae ? { label: (ae.textContent || '').trim().slice(0, 12), inRow: !!(ae.closest && ae.closest('#volStepChips297')), isBody: ae === document.body } : null
    };
  });
  const watch = () => p.evaluate(() => {
    window.__w17said = [];
    const seen = new Map();
    new MutationObserver((ms) => {
      for (const m of ms) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!t) continue;
        let e = t;
        while (e && e !== document.body && !(e.getAttribute && (e.getAttribute('aria-live') !== null || e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert'))) e = e.parentElement;
        if (!e || e === document.body || e.getAttribute('aria-live') === 'off') continue;
        const txt = (e.textContent || '').trim();
        if (!txt || seen.get(e) === txt) continue;
        seen.set(e, txt);
        window.__w17said.push(txt.slice(0, 60));
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    return true;
  });
  const press = async (label) => {
    await p.evaluate(() => { window.__w17said.length = 0; });
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await p.locator('#volStepChips297 button').filter({ hasText: new RegExp('^' + esc + '$') }).first().click();
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__w17said.slice());
  };

  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const row = document.getElementById('volStepRow297');
    const s = row && row.closest('section');
    if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
    if (row) row.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => { const b = document.querySelector('#volStepChips297 button'); return !!(b && b.offsetParent); }), true,
    'premise: the volume-step chips are on screen');
  assert.equal((await state()).chips.length, 4, 'premise: the row carries its four chips');
  assert.equal(await watch(), true, 'the page was watched for what it says');

  // the promise: the chip sets the step, says it once, and keeps the keyboard on itself
  const said = await press('10');
  const after = await state();
  assert.equal(after.step, 10, 'the chip set the step, the store holds ' + after.step);
  assert.equal(after.chips.find((c) => c.label === '10').pressed, 'true', 'the chip is the pressed one');
  assert.equal(said.includes('Volume step: 10'), true, 'the chip said the step it set, the page said ' + JSON.stringify(said));
  assert.equal(said.filter((s) => s === 'Volume step: 10').length, 1, 'it said it once, the page said ' + JSON.stringify(said));
  assert.equal(after.focus.inRow, true, 'the keyboard stayed in the row, focus went to ' + JSON.stringify(after.focus));
  assert.equal(after.focus.label, '10', 'the keyboard is on the chip just pressed, focus went to ' + JSON.stringify(after.focus));

  // and again for another chip
  const said2 = await press('20');
  const after2 = await state();
  assert.equal(after2.step, 20, 'the second chip set its step, the store holds ' + after2.step);
  assert.equal(said2.includes('Volume step: 20'), true, 'the second chip said its step, the page said ' + JSON.stringify(said2));
  assert.equal(after2.focus.label, '20', 'the keyboard followed the second press, focus went to ' + JSON.stringify(after2.focus));

  // and the smallest step says itself, not a longer one
  const said3 = await press('1');
  const after3 = await state();
  assert.equal(after3.step, 1, 'the smallest chip set the step, the store holds ' + after3.step);
  assert.equal(said3.includes('Volume step: 1'), true, 'the smallest chip said its own step, the page said ' + JSON.stringify(said3));
});
