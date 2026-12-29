// Round 8213: the backup export kept the first ten rows in stored order, while the restore keeps the ten
// newest by t. For a store holding more than ten rows the two rules keep different tens: measured on the
// base tree with twelve rows whose t values alternate high and low, the export carried r0..r9 and left out
// r10, the newest row at t 510, while carrying r1 at t 101 - a backup that silently drops the download a
// person most recently made, and a different ten from the one a restore of the same file would keep.
// This test builds that twelve-row store and requires the export to carry the ten newest by t, in order,
// with the newest present; it also pins that the card still draws all twelve, since the cap belongs to the
// backup and not to the screen.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const rows = [];
  for (let i = 0; i < 12; i++) rows.push({ url: 'https://example.test/r' + i + '.mp4', title: 'Row ' + i, kind: 'video', t: i % 2 ? 100 + i : 500 + i });
  const newest = rows.reduce((a, b) => (b.t > a.t ? b : a));
  await p.evaluate((r) => localStorage.setItem('vp-dl-hist', JSON.stringify(r)), rows);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);

  // the screen shows every row it holds - the ten-row cap belongs to the backup, not the card
  const chips = await p.evaluate(() => document.querySelectorAll('#dlHist li button').length);
  assert.equal(chips, 12, 'the card still draws all twelve rows it holds: ' + chips);

  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  const carried = data.dlHistory || [];
  assert.equal(carried.length, 10, 'the backup carries ten rows: ' + carried.length);
  const expected = rows.slice().sort((a, b) => b.t - a.t).slice(0, 10);
  assert.deepEqual(carried.map(r => r.url), expected.map(r => r.url), 'the ten newest by t, newest first: ' + JSON.stringify(carried.map(r => r.t)));
  assert.ok(carried.some(r => r.url === newest.url), 'the newest download is in the backup: ' + newest.url);
  assert.deepEqual(carried.map(r => r.t), expected.map(r => r.t), 'the times travel with the rows, newest first');
  assert.deepEqual(errors, []);
  console.log('PASS the backup carries the ten newest downloads, the same ten the restore keeps');
}).catch(e => { console.error(e); process.exitCode = 1; });
