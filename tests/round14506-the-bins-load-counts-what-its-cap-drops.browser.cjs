// Round 14506 (w11): a bin store with more rows than the cap says what the load dropped.
//
// The bin holds 20. The add path caps on every insert and counts what falls off (rounds 8240 and 14496), but the load path
// sliced a stored list to BIN_CAP without counting, so a store with more than 20 rows lost its oldest at load and rewrote
// itself with no word - while the panel already speaks for the rows that aged out and the rows it could not read. This
// seeds 25 good rows and requires the panel to name the 5 the cap took, in the sentence the add path already uses.
//
// The sentence is polled for, not slept for: the panel paints after the click, and a loaded box paints later. That is how
// the first version of this guard was green in the clone that wrote it and red inside a landing.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const rows = [];
  for (let i = 0; i < 25; i++) {
    rows.push({ list: 'favs', at: Date.now() - (i + 1) * 3600000, item: { id: 'vid' + String(95000000 + i), title: 'B' + i } });
  }
  await p.evaluate((R) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(R));
  }, rows);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(800);
  const stored = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).length);
  assert.equal(stored, 20, 'the store is cut to the 20 the cap allows, got: ' + stored);
  await p.click('#binBtn', { force: true });
  const deadline = Date.now() + 6000;
  let out = { rows: 0, said: '' };
  while (Date.now() < deadline) {
    out = await p.evaluate(() => {
      const list = document.querySelector('#binList');
      const text = list ? (list.textContent || '').replace(/\s+/g, ' ').trim() : '';
      return {
        rows: document.querySelectorAll('#binList .bin-row').length,
        said: /holds 20/.test(text) ? text.slice(0, 160) : ''
      };
    });
    if (out.said) break;
    await p.waitForTimeout(200);
  }
  assert.equal(out.rows, 20, 'the panel lists the 20 rows that were kept');
  assert.ok(/holds 20/i.test(out.said) && /5 older entries were dropped/i.test(out.said),
    'the panel names the 5 rows the load dropped, got: ' + JSON.stringify(out.said));
});
