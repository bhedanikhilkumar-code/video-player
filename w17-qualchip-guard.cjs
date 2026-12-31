// Round ROUNDNNN (lane w17): the quality chips say the quality they set.
// The quality row's chips change what the app asks the player for, and the press said nothing: measured on the base with a
// YouTube link loaded, 1080p HD, 720p HD and Large each left every live region untouched, with no note and no toast. The grid
// row next door toasts "Grid: Thirds" for its own one-press change, the speed chips flash the new speed and the A-B chips say
// their line - and the quality chips' two note hooks are never defined anywhere in the tree.
//
// The pin carries the fix's own promise and the neighbours it must not break: the chip still becomes the pressed one and the
// store still takes the value, and the app says the quality once.
// GUARD-BUDGET: 120 s - measured BUDGETNNN s on this box: one boot pair from the harness, one link boot so a video is open
// (the quality row only renders then), two chip presses.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const state = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    let quality = null;
    try { quality = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').quality; } catch (e) {}
    const chips = [...document.querySelectorAll('#qualityChips button')].map((b) => ({ v: b.dataset.value, label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }));
    return { toast: t ? (t.textContent || '').trim() : '', quality, chips };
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
  const press = async (value) => {
    await p.evaluate(() => { window.__w17said.length = 0; });
    await p.click(`#qualityChips button[data-value="${value}"]`);
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__w17said.slice());
  };

  // a video in the link, so the quality row is on the page
  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const b = document.querySelector('#qualityChips button');
    if (b) {
      const s = b.closest('section');
      if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
      b.scrollIntoView({ block: 'center' });
    }
  });
  await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => { const b = document.querySelector('#qualityChips button'); return !!(b && b.offsetParent); }), true,
    'premise: the quality chips are on screen');
  assert.equal(await watch(), true, 'the page was watched for what it says');

  // the promise: the chip sets the quality and says it, once
  const said = await press('hd1080');
  const after = await state();
  assert.equal(after.quality, 'hd1080', 'the chip set the quality, the store holds ' + after.quality);
  assert.equal(after.chips.find((c) => c.v === 'hd1080').pressed, 'true', 'the chip is the pressed one');
  assert.equal(said.some((s) => /Quality: 1080p HD/.test(s)), true, 'the chip said the quality it set, the page said ' + JSON.stringify(said));
  assert.equal(said.filter((s) => /Quality: 1080p HD/.test(s)).length, 1, 'it said it once, the page said ' + JSON.stringify(said));

  // and again for another chip
  const said2 = await press('hd720');
  const after2 = await state();
  assert.equal(after2.quality, 'hd720', 'the second chip set its quality, the store holds ' + after2.quality);
  assert.equal(said2.some((s) => /Quality: 720p HD/.test(s)), true, 'the second chip said its quality, the page said ' + JSON.stringify(said2));
});
