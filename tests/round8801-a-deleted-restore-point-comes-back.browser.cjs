// Run: node tests/round8801-a-deleted-restore-point-comes-back.browser.cjs
// Round 8801 (w6): the Delete chip on a restore point sits a finger-width from Peek and Pin, and a restore point is
// the only rollback a person has. The tap deletes it and the toast that follows carries an Undo that re-files the point
// with its timestamp, name and pin. This pins that way back: without it, a miss-tap looks exactly like the app deciding
// the snapshot was not worth keeping, and the next time a list goes wrong there is nothing to go back to.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const point = (ts, name) => ({ ts, kind: 'manual', name, pin: false,
    d: { queue: [{ id: 'M7lc1UVf-VE', title: 'Queued one' }], favs: [], later: [], playlists: [], hist: [] } });
  const seed = [point(Date.now() - 600e3, 'Before cleanup'), point(Date.now() - 3600e3, 'Older point')];
  await p.evaluate((pts) => {
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify(pts));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, seed);
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').map((x) => x.name || String(x.ts)));
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#rpRows .row')).length);
  const rowText = () => p.evaluate(() => Array.from(document.querySelectorAll('#rpRows .row')).map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()));

  assert.deepEqual(await stored(), ['Before cleanup', 'Older point'], 'the two points are on the card to begin with');
  assert.equal(await rows(), 2, 'and both draw a row');

  const found = await p.evaluate(() => {
    const box = document.getElementById('rpRows');
    if (!box) return { ok: false, why: 'no #rpRows' };
    const chips = Array.from(box.querySelectorAll('button'));
    const del = chips.filter((b) => (b.textContent || '').trim() === 'Delete' && /\d{1,2}[/.]\d{1,2}[/.]\d{4}/.test(b.getAttribute('aria-label') || ''))[0];
    if (!del) return { ok: false, why: 'no Delete chip', chips: chips.map((b) => (b.textContent || '').trim()) };
    del.id = 'rpDel8801';
    return { ok: true, aria: del.getAttribute('aria-label') };
  });
  assert.equal(found.ok, true, 'the newest point has its Delete chip: ' + JSON.stringify(found));

  await p.click('#rpDel8801');
  await p.waitForTimeout(500);
  assert.deepEqual(await stored(), ['Older point'], 'the tap deletes that point and only that point');
  assert.equal(await rows(), 1, 'the card shows the one that is left');

  const undo = await p.evaluate(() => {
    const b = document.querySelector('.vp-undo');
    return b ? { text: (b.textContent || '').trim(), title: b.getAttribute('title') || '' } : null;
  });
  assert.ok(undo, 'the toast that follows carries a way back; a deleted restore point with no undo is a snapshot lost to a miss-tap');
  assert.match(undo.title, /Restore point deleted/, 'the Undo names the thing it undoes: ' + JSON.stringify(undo));

  await p.click('.vp-undo');
  await p.waitForTimeout(800);
  assert.deepEqual(await stored(), ['Before cleanup', 'Older point'], 'one tap on Undo files the point back, newest first, with its name');
  assert.equal(await rows(), 2, 'and it is on the card again');
  const texts = await rowText();
  assert.match(texts[0], /Before cleanup/, 'the row still carries the name it was given: ' + JSON.stringify(texts));
  assert.match(texts[0], /Queue 1/, 'and the snapshot it held, not an empty placeholder: ' + JSON.stringify(texts));
});
