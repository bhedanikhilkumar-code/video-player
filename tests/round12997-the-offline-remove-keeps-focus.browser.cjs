// Round 12997 (w19): removing a waiting offline link with the keyboard keeps focus in the page - the next row's Remove, or
// the link field once the card is empty.
//
// The offline links card lists links saved while offline, each row carrying Play, Queue and a Remove chip. Remove repainted
// the card and left no focus home, so a keyboard user landed on the page body - and when the last link went the card hides
// itself, so there was nothing left to focus at all.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'offfocus001' }, { id: 'offfocus002' }]));
  });
  await boot();
  await p.waitForTimeout(900);
  const read = () => p.evaluate(() => {
    const a = document.activeElement;
    return { rows: document.querySelectorAll('.ol470-row').length, tag: a ? a.tagName : 'none', id: a ? a.id : '', label: a ? (a.getAttribute('aria-label') || a.textContent || '').slice(0, 34) : '' };
  });
  const pressRemove = async () => {
    await p.focus('.ol470-row button[aria-label^="Remove"]');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
  };

  await pressRemove();
  const first = await read();
  assert.equal(first.rows, 1, 'one waiting link is left: ' + JSON.stringify(first));
  assert.match(first.label, /Remove/, 'focus lands on the Remove chip of the row that took its place, not on the body: ' + JSON.stringify(first));

  await pressRemove();
  const last = await read();
  assert.equal(last.rows, 0, 'the card is empty and hides itself: ' + JSON.stringify(last));
  assert.ok(!/BODY/.test(last.tag), 'with no row left, focus stays in the page rather than on the body: ' + JSON.stringify(last));
  assert.match(last.tag, /INPUT/, 'and lands on the link field, where a new link would be typed: ' + JSON.stringify(last));
  console.log('PASS removing a waiting offline link keeps focus in the page');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
