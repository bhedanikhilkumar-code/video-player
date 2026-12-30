// GUARD-BUDGET: 60 s - one boot, a note typed and cleared, then one language change; measured 25 s on this box 2026-12-27
// Round 14834 (lane w17): the Undo chip on a showing note follows a language chosen after it.
//
// Measured on main: clear a note and the toast reads "Note clearedUndo (Alt+Z)". Choose Hindi and the sentence follows -
// "नोट मिटाया गया" - while the chip beside it still reads "Undo (Alt+Z)". The chip's label is written once, when the
// chip is made; nothing relabels it when the language changes.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
  await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  const note = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const chip = t ? t.querySelector('.vp-undo') : null;
    return { shown: !!(t && t.classList.contains('show')), text: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : '', chip: chip ? (chip.textContent || '').trim() : null };
  });
  await p.locator('#noteBox').click();
  await p.keyboard.type('note for the language check');
  await p.waitForTimeout(1000);
  await p.locator('#noteClearBtn').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(900);
  const before = await note();
  console.log('before: ' + JSON.stringify(before));
  assert.ok(before.shown && before.chip, 'the note and its Undo chip were not on screen: ' + JSON.stringify(before));
  assert.equal(before.chip, 'Undo (Alt+Z)', 'the chip did not start in English: ' + JSON.stringify(before.chip));

  await p.evaluate(() => { const b = document.getElementById('langBtn'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const after = await note();
  console.log('after the language change: ' + JSON.stringify(after));
  assert.ok(after.shown, 'the note went away on the language change');
  assert.notEqual(after.chip, 'Undo (Alt+Z)', 'the Undo chip stayed in English under a sentence in another language: ' + JSON.stringify(after));
  assert.ok(/पहले जैसा करें/.test(after.chip), 'the Undo chip did not take the new language: ' + JSON.stringify(after.chip));

  // a chip made after the change is already in the language now chosen
  await p.locator('#noteBox').click();
  await p.keyboard.type('second note in the new language');
  await p.waitForTimeout(900);
  await p.locator('#noteClearBtn').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(900);
  const fresh = await note();
  console.log('a new note cleared after the change: ' + JSON.stringify(fresh));
  assert.ok(fresh.shown && fresh.chip, 'the second note and its chip were not on screen: ' + JSON.stringify(fresh));
  assert.ok(/पहले जैसा करें/.test(fresh.chip), 'a chip made after the language change came out in the old language: ' + JSON.stringify(fresh.chip));

  // and the next language change moves it again - the chip is not stuck in one direction
  await p.evaluate(() => { const b = document.getElementById('langBtn'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const third = await note();
  console.log('after the next language change: ' + JSON.stringify(third));
  assert.ok(/પાછું લાવો/.test(third.chip), 'the chip did not follow the next language change: ' + JSON.stringify(third.chip));

  await p.evaluate(() => { const b = document.getElementById('langBtn'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const back = await note();
  console.log('after switching back to English: ' + JSON.stringify(back));
  assert.equal(back.chip, 'Undo (Alt+Z)', 'the chip did not come back to English: ' + JSON.stringify(back.chip));
  console.log('PASS: the Undo chip follows the language chosen after it, in both directions.');
});
