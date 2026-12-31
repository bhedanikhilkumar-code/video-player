// Round 8835 (w6): the Pin chip's own label promised "it is kept past the 6-point limit" - but trim483 caps pinned
// points at six too. Measured on main before the fix: six pinned points, a seventh imported and pinned, the card held
// seven pinned, and the next save dropped the oldest pinned point while the message said only "this card keeps 6".
// Pinning now refuses at six and says why.
const assert = require('node:assert/strict');
function pt(ts, name, qid) { return { ts, kind: 'manual', name, d: { queue: [{ id: qid, title: 'Video ' + qid }], favs: [], later: [], playlists: [] } }; }
const pack = (arr) => Buffer.from(JSON.stringify({ vpRestorePoints484: arr }));
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const msg = () => p.evaluate(() => document.getElementById('rpMsg').textContent);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').map((x) => (x.name || 'manual') + (x.pin === true ? '*' : '')));
  const pinRow = (name) => p.evaluate((n) => {
    const rows = [...document.querySelectorAll('#rpRows > div.row')];
    for (const r of rows) {
      const label = (r.querySelector('span.hint') || {}).textContent || '';
      if (label.indexOf(n) === 0) {
        const b = [...r.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'Pin');
        if (b) { const lab = b.getAttribute('aria-label'); b.click(); return lab; }
      }
    }
    return 'no pin button';
  }, name);
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  await p.locator('#rpImportFile483').setInputFiles({ name: 'six.json', mimeType: 'application/json', buffer: pack([1, 2, 3, 4, 5, 6].map((i) => pt(1000 + i, 'P' + i, 'pnt0000000' + i))) });
  await p.waitForTimeout(400);
  for (const n of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']) { await pinRow(n); await p.waitForTimeout(120); }
  assert.equal((await store()).filter((x) => x.endsWith('*')).length, 6, 'six pinned points are held');

  await p.locator('#rpImportFile483').setInputFiles({ name: 'seven.json', mimeType: 'application/json', buffer: pack([pt(2000, 'Q1', 'qnt0000000' + 1)]) });
  await p.waitForTimeout(400);
  const label = await pinRow('Q1');
  assert.match(label, /up to six pinned/, 'the label names the pinned ceiling it promises to keep past: ' + label);
  assert.equal(await msg(), 'This card keeps six pinned restore points. Unpin one first.', 'pinning a seventh says why it did not happen');
  assert.deepEqual((await store()).slice().sort(), ['P1*', 'P2*', 'P3*', 'P4*', 'P5*', 'P6*', 'Q1'].sort(), 'nothing is pinned past six and nothing is dropped');

  await p.evaluate(() => document.getElementById('rpSave').click());
  await p.waitForTimeout(500);
  assert.deepEqual((await store()).slice().sort(), ['manual', 'P1*', 'P2*', 'P3*', 'P4*', 'P5*', 'P6*', 'Q1'].sort(), 'a save after the refused pin keeps every pinned point: ' + JSON.stringify(await store()));
  console.log('Round 8835: pinning a seventh point is refused with the ceiling named, and the six pinned points survive the next save');
});
