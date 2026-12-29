// GUARD-BUDGET: 60 s - one boot, a note typed and cleared, and its Undo; measured 22 s on this box 2026-12-27
// Round w17: the Undo on a cleared note puts the note back on screen, not only in the store.
//
// Measured on main: typing a note, pressing "Clear note" and then Undo put the note back in vp-notes.v1 - the store held
// it again - while the text box in front of the person stayed empty and the card said nothing. The undo restored the
// store and then repainted the card from the in-memory map, which still had no note for this video, so the repaint wiped
// the box it had just filled. A person who presses Undo has to see the note come back.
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
  const read = () => p.evaluate(() => ({
    box: (document.getElementById('noteBox') || {}).value || '',
    status: (document.getElementById('noteStatus') || {}).textContent || '',
    toast: (() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; })(),
    store: localStorage.getItem('vp-notes.v1') || ''
  }));
  await p.locator('#noteBox').click();
  await p.keyboard.type('undo brings this note back');
  await p.waitForTimeout(1200);
  const saved = await read();
  console.log('saved: ' + JSON.stringify(saved));
  assert.equal(saved.box, 'undo brings this note back', 'the note was not in the box after typing it');
  assert.ok(/undo brings this note back/.test(saved.store), 'the note was not written to the store: ' + JSON.stringify(saved.store));

  await p.locator('#noteClearBtn').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1000);
  const cleared = await read();
  console.log('cleared: ' + JSON.stringify(cleared));
  assert.equal(cleared.box, '', 'the clear did not empty the box');
  assert.ok(!/undo brings this note back/.test(cleared.store), 'the clear left the note in the store: ' + JSON.stringify(cleared.store));

  const undo = await p.$('#vpToast .vp-undo');
  assert.ok(undo, 'the clear offered no Undo');
  await undo.focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1400);
  const undone = await read();
  console.log('after Undo: ' + JSON.stringify(undone));
  assert.ok(/undo brings this note back/.test(undone.store), 'the Undo did not put the note back in the store: ' + JSON.stringify(undone.store));
  assert.equal(undone.box, 'undo brings this note back', 'the Undo left the box empty while the store held the note: ' + JSON.stringify(undone.box));
  console.log('PASS the Undo on a cleared note shows the note again');
});
