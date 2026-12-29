// GUARD-BUDGET: 60 s - one boot, one tag added, one removed; measured 25 s on this box 2026-12-27
// Round 14777 (lane w17): the tags card's own line follows a tag off a video, not only a tag on.
//
// Measured on main: with a tag added the card's line says "Tagged: math - Other two". Pressing the chip that takes
// that tag off the video removed it from the store and repainted the card, while the line kept saying "Tagged: math -
// Other two" - the card claimed a tag the store no longer held. The add path hands the line a new sentence; the
// removal path never touched it.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [{ id: 'w17tag00001', title: 'Other two', added: Date.now() }], favs: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  await p.evaluate(() => {
    const c = document.getElementById('tagsCard');
    if (!c) throw new Error('the tags card is not on the page');
    c.open = true;
    c.dispatchEvent(new Event('toggle'));
  });
  await p.waitForTimeout(600);
  const read = () => p.evaluate(() => ({
    line: (document.getElementById('tgMsg') || {}).textContent || '',
    store: localStorage.getItem('vp-tags.v1') || '',
    options: Array.from((document.getElementById('tgVid') || {}).options || []).map(o => o.value)
  }));
  const before = await read();
  console.log('options: ' + JSON.stringify(before.options));
  assert.ok(before.options.indexOf('w17tag00001') >= 0, 'the saved video is not in the tags card picker: ' + JSON.stringify(before.options));

  await p.evaluate(() => {
    const v = document.getElementById('tgVid');
    v.value = 'w17tag00001';
    v.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.locator('#tgIn').click();
  await p.keyboard.type('math');
  await p.locator('#tgAdd').click();
  await p.waitForTimeout(700);
  const added = await read();
  console.log('after add: ' + JSON.stringify(added.line));
  assert.ok(/Tagged: math/.test(added.line), 'the add path did not say the tag is on: ' + JSON.stringify(added.line));
  assert.ok(/"math"/.test(added.store), 'the tag was not written to the store: ' + JSON.stringify(added.store));

  await p.evaluate(() => {
    const chip = document.querySelector('#tgList button[aria-label^="Remove tag from"]');
    if (!chip) throw new Error('the chip that takes a tag off is not there');
    chip.click();
  });
  await p.waitForTimeout(800);
  const off = await read();
  console.log('after removal: ' + JSON.stringify(off.line) + ' store ' + JSON.stringify(off.store));
  assert.ok(off.store.indexOf('"math"') < 0, 'the tag was not removed from the store: ' + JSON.stringify(off.store));
  assert.ok(!/Tagged:/.test(off.line), 'the card still says the tag is on after it was taken off: ' + JSON.stringify(off.line));
  assert.ok(/Removed tag:\s*math/.test(off.line), 'the card did not name the tag it took off: ' + JSON.stringify(off.line));
  assert.ok(/Other two/.test(off.line), 'the card did not name the video the tag left: ' + JSON.stringify(off.line));
  console.log('PASS: the card says the tag left the video, and the store agrees.');
});
