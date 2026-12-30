// Round 12979 (w19): removing a history row with the keyboard keeps focus in the list - the next row's Remove, or the empty line.
//
// Round 9008 gave every list row a focus home after its action chip removed it: the row that took its place, or the list's
// own empty line. History's Remove is not the row's action chip - it is an extra chip beside "Save" - so the check that
// decides whether to move focus never saw it, and removing a history row dropped focus to the document: a keyboard user
// landed at the top of the page with the list still under them.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'histfocus01', title: 'Alpha clip' }, { id: 'histfocus02', title: 'Beta clip' }] }));
  });
  await boot();
  const read = () => p.evaluate(() => {
    const a = document.activeElement;
    return { rows: document.querySelectorAll('#histList .lib-item').length, tag: a ? a.tagName : 'none', cls: a ? a.className : '', label: a ? (a.getAttribute('aria-label') || a.textContent || '').slice(0, 40) : '' };
  });
  const pressRemove = () => p.evaluate(async () => {
    const chip = [...document.querySelectorAll('#histList button')].find((b) => (b.getAttribute('aria-label') || '').startsWith('Remove:'));
    chip.focus();
    chip.click();
    await new Promise((r) => setTimeout(r, 400));
  });

  await pressRemove();
  const first = await read();
  assert.equal(first.rows, 1, 'one history row is left: ' + JSON.stringify(first));
  assert.match(first.label, /Remove: Beta clip/, 'focus lands on the Remove chip of the row that took its place, not on the document: ' + JSON.stringify(first));

  await pressRemove();
  const last = await read();
  assert.equal(last.rows, 0, 'the history list is empty: ' + JSON.stringify(last));
  assert.match(last.cls, /lib-empty/, 'with no row left, focus lands on the list\'s own empty line: ' + JSON.stringify(last));
  console.log('PASS removing a history row keeps focus in the list');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
