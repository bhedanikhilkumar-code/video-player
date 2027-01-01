// Round 16687 (lane w17): the auto-dim chips say the time they set, and keep the keyboard on the chip you pressed.
// The auto-dim row's chips ("Off", "30 s", "1 min", "2 min") change how long the app waits before the screen sinks, and the
// press said nothing at all: measured on the base, pressing "30 s" then "1 min" left every live region untouched with no note
// and no toast, and the repaint threw the keyboard back to the page body, so the next Tab started again from the top. The row's
// own hint line (#autoDimHint285) is a plain hint with no live region, so it could not have spoken either. The app's other
// one-press rows answer - the grid row toasts "Grid: Thirds", the quality chips say "Quality: 1080p HD", the speed chips flash
// the new speed.
//
// The pin carries the fix's own promise and what it must not break: the chip becomes the pressed one, the store takes the
// value, the app says the chosen time once, and focus is still on that chip afterwards.
// GUARD-BUDGET: 120 s - measured 26 s on this box: one boot pair from the harness, one link boot so a video is open
// (the auto-dim row lives in the controls card, which only renders then), three chip presses with a 700 ms wait each.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const state = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    let autoDim = null;
    try { autoDim = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').autoDim285; } catch (e) {}
    const chips = [...document.querySelectorAll('#autoDimChips285 button')].map((b) => ({ label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }));
    const ae = document.activeElement;
    return {
      toast: t ? (t.textContent || '').trim() : '', autoDim, chips,
      focus: ae ? { label: (ae.textContent || '').trim().slice(0, 12), inRow: !!(ae.closest && ae.closest('#autoDimChips285')), isBody: ae === document.body } : null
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
    await p.locator('#autoDimChips285 button').filter({ hasText: new RegExp('^' + esc + '$') }).first().click();
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__w17said.slice());
  };

  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const row = document.getElementById('autoDimRow285');
    const s = row && row.closest('section');
    if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
    if (row) row.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => { const b = document.querySelector('#autoDimChips285 button'); return !!(b && b.offsetParent); }), true,
    'premise: the auto-dim chips are on screen');
  assert.equal((await state()).chips.length, 4, 'premise: the row carries its four chips');
  assert.equal(await watch(), true, 'the page was watched for what it says');

  // the promise: the chip sets the time, says it once, and keeps the keyboard on itself
  const said = await press('30 s');
  const after = await state();
  assert.equal(after.autoDim, 30, 'the chip set the wait, the store holds ' + after.autoDim);
  assert.equal(after.chips.find((c) => c.label === '30 s').pressed, 'true', 'the chip is the pressed one');
  assert.equal(said.some((s) => /Auto-dim: 30 s/.test(s)), true, 'the chip said the time it set, the page said ' + JSON.stringify(said));
  assert.equal(said.filter((s) => /Auto-dim: 30 s/.test(s)).length, 1, 'it said it once, the page said ' + JSON.stringify(said));
  assert.equal(after.focus.inRow, true, 'the keyboard stayed in the row, focus went to ' + JSON.stringify(after.focus));
  assert.equal(after.focus.label, '30 s', 'the keyboard is on the chip just pressed, focus went to ' + JSON.stringify(after.focus));

  // and again for another chip
  const said2 = await press('1 min');
  const after2 = await state();
  assert.equal(after2.autoDim, 60, 'the second chip set its wait, the store holds ' + after2.autoDim);
  assert.equal(said2.some((s) => /Auto-dim: 1 min/.test(s)), true, 'the second chip said its time, the page said ' + JSON.stringify(said2));
  assert.equal(after2.focus.label, '1 min', 'the keyboard followed the second press, focus went to ' + JSON.stringify(after2.focus));

  // and turning it off says so too
  const said3 = await press('Off');
  const after3 = await state();
  assert.equal(after3.autoDim, 0, 'Off turned it off, the store holds ' + after3.autoDim);
  assert.equal(said3.some((s) => /Auto-dim: Off/.test(s)), true, 'Off said it turned off, the page said ' + JSON.stringify(said3));
});
