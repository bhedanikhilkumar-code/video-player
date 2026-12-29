// A stored restore point whose timestamp cannot be a date (a hand-edited store, or a file written
// by another tool) reached the card as a row dated "Invalid Date". Points whose ts is not a real
// time are now ignored on load, like points without a snapshot.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const good = { ts: Date.now(), kind: 'manual', d: { queue: [{ id: 'abcdefghijk', title: 'Kept' }], favs: [], later: [], playlists: [] } };
  const bad = { ts: 1e300, kind: 'manual', d: { queue: [{ id: 'lmnopqrstuv', title: 'Impossible date' }], favs: [], later: [], playlists: [] } };
  await p.evaluate(x => { localStorage.setItem('vp-restorepoints.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, [good, bad]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const c = document.getElementById('restoreCard'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(300);
  const info = await p.evaluate(() => {
    const rows = document.getElementById('rpRows');
    return { rows: rows ? rows.children.length : -1, text: rows ? rows.textContent : '' };
  });
  assert.equal(info.rows, 1, 'only the point with a real date is listed: ' + JSON.stringify(info).slice(0, 200));
  assert.doesNotMatch(info.text, /Invalid Date/, 'no row is dated Invalid Date: ' + info.text.slice(0, 120));
  assert.match(info.text, /Kept|Queue 1/, 'the good point is still there: ' + info.text.slice(0, 120));
  assert.deepEqual(errors, []);
  console.log('PASS a restore point with an impossible timestamp is not listed');
}).catch(e => { console.error(e); process.exitCode = 1; });
