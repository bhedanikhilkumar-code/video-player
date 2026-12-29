// GUARD-BUDGET: 50 s - one boot, one reload.
// Round 13724 (lane 13): the fade length is offered whenever a fade is on.
//
// The "Fade over" row is the only place the fade length can be chosen, and it controls both checkboxes in that card - the sound
// and the picture. It was shown only while the SOUND fade was on, so a person who wanted just the picture to dim at 2 minutes
// had a checkbox saying "in the last 1 min" and no way to change it. This pins the row to either fade.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    localStorage.setItem('vp-sleep-fade.v1', '0');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ sleepPicFade: true }));
  });
  await boot();
  await p.waitForTimeout(1800);
  await p.evaluate(() => {
    let el = document.getElementById('sleepFadeLenRow507');
    while (el && el.tagName !== 'DETAILS') el = el.parentElement;
    if (el) { el.open = true; el.dispatchEvent(new Event('toggle')); }
  });
  await p.waitForTimeout(500);
  const s = await p.evaluate(() => {
    const row = document.getElementById('sleepFadeLenRow507');
    const r = row && row.getBoundingClientRect();
    const chips = Array.from(document.querySelectorAll('#sleepFadeLenChips507 button')).map((b) => b.textContent.trim());
    const pic = document.getElementById('sleepPicFadeT');
    return { hidden: row ? row.hidden : null, w: r ? Math.round(r.width) : null, chips, pic: pic ? pic.textContent.trim() : null };
  });
  // The sleep card sits in a closed panel in this harness, so the row's own hidden flag is the measure of "offered", and the
  // chip click below proves the row is live rather than merely un-hidden.
  assert.equal(s.hidden, false, 'with the picture fade on, the fade length row is offered, saw ' + JSON.stringify(s));
  assert.ok(s.chips.length === 3, 'the row carries its three lengths, saw ' + JSON.stringify(s.chips));
  const chosen = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#sleepFadeLenChips507 button')).find((x) => /2 min/.test(x.textContent));
    if (!b) return null;
    b.click();
    return document.getElementById('sleepPicFadeT').textContent.trim();
  });
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => document.getElementById('sleepPicFadeT').textContent.trim());
  assert.ok(/2 min/.test(after), 'choosing 2 minutes rewrites the picture checkbox sentence, saw ' + JSON.stringify(after));
  console.log('fade length: offered with the picture fade alone, and it sets the picture length');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
