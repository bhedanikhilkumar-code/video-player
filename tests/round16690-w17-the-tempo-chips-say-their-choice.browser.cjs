// Round 16690 (lane w17): the tempo-trainer chips say what they set, and keep the keyboard on the chip you pressed.
// The Tempo trainer row's chips ("Off", "Faster each loop", "Slower each loop") decide whether each pass of an A-B loop steps
// the speed a notch, and the press said nothing at all: measured on the base, pressing "Faster each loop" then "Slower each
// loop" left every live region untouched, with no note and no toast. The row's hint (#tempoHint297) is a plain hint with no live
// region, so it could not have spoken either. The press rebuilds the chip box, so the button that had the keyboard is thrown
// away and focus falls to the page body - the next Tab starts again from the top. The app's other one-press rows answer: the grid
// row toasts "Grid: Thirds", the quality chips say "Quality: 1080p HD", the auto-dim chips say "Auto-dim: 30 s".
//
// The pin carries the fix's own promise and what it must not break: the chip becomes the pressed one, the store takes the value,
// the app says the choice once, and focus is still on that chip afterwards.
// GUARD-BUDGET: 120 s - measured 53 s on this box (30 s on the red run): one boot pair from the harness, one link boot so the A-B loop row and
// the tempo row beside it render, three chip presses with a 700 ms wait each.
// The watcher ignores the app's own link-failure notice ("This video is taking too long to load"), which the blocked
// YouTube iframe raises on this box and which has nothing to do with the chip press.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const state = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    let tempo = null;
    try { tempo = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').tempoAB297; } catch (e) {}
    const chips = [...document.querySelectorAll('#tempoChips297 button')].map((b) => ({ label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }));
    const ae = document.activeElement;
    return {
      toast: t ? (t.textContent || '').trim() : '', tempo, chips,
      focus: ae ? { label: (ae.textContent || '').trim().slice(0, 24), inRow: !!(ae.closest && ae.closest('#tempoChips297')), isBody: ae === document.body } : null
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
        if (/taking too long to load|Check your internet/i.test(txt)) continue;
        seen.set(e, txt);
        window.__w17said.push(txt.slice(0, 60));
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    return true;
  });
  const press = async (label) => {
    await p.evaluate(() => { window.__w17said.length = 0; });
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await p.locator('#tempoChips297 button').filter({ hasText: new RegExp('^' + esc + '$') }).first().click();
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__w17said.slice());
  };

  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const row = document.getElementById('tempoRow297');
    const s = row && row.closest('section');
    if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
    if (row) row.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => { const b = document.querySelector('#tempoChips297 button'); return !!(b && b.offsetParent); }), true,
    'premise: the tempo-trainer chips are on screen');
  assert.equal((await state()).chips.length, 3, 'premise: the row carries its three chips');
  assert.equal(await watch(), true, 'the page was watched for what it says');

  // the promise: the chip sets the trainer, says it once, and keeps the keyboard on itself
  const said = await press('Faster each loop');
  const after = await state();
  assert.equal(after.tempo, 1, 'the chip set the trainer, the store holds ' + after.tempo);
  assert.equal(after.chips.find((c) => c.label === 'Faster each loop').pressed, 'true', 'the chip is the pressed one');
  assert.equal(said.includes('Tempo trainer: Faster each loop'), true, 'the chip said what it set, the page said ' + JSON.stringify(said));
  assert.equal(said.filter((s) => s === 'Tempo trainer: Faster each loop').length, 1, 'it said it once, the page said ' + JSON.stringify(said));
  assert.equal(after.focus.inRow, true, 'the keyboard stayed in the row, focus went to ' + JSON.stringify(after.focus));
  assert.equal(after.focus.label, 'Faster each loop', 'the keyboard is on the chip just pressed, focus went to ' + JSON.stringify(after.focus));

  // and again for the other direction
  const said2 = await press('Slower each loop');
  const after2 = await state();
  assert.equal(after2.tempo, -1, 'the second chip set its direction, the store holds ' + after2.tempo);
  assert.equal(said2.includes('Tempo trainer: Slower each loop'), true, 'the second chip said its direction, the page said ' + JSON.stringify(said2));
  assert.equal(after2.focus.label, 'Slower each loop', 'the keyboard followed the second press, focus went to ' + JSON.stringify(after2.focus));

  // and turning it off says so too
  const said3 = await press('Off');
  const after3 = await state();
  assert.equal(after3.tempo, 0, 'Off turned the trainer off, the store holds ' + after3.tempo);
  assert.equal(said3.includes('Tempo trainer: Off'), true, 'Off said it turned off, the page said ' + JSON.stringify(said3));
});
