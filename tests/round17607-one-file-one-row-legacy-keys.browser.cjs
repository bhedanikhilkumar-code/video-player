// Round 17607 (w31): one file is one row on the Recommended shelf, whatever shape an older build keyed its place and history
// row under. Round 12992 closed this for the identity key ("<name>|<size>|<modified>" against "file:<name>|<size>|<modified>")
// and both passes mark that pair. A place an older build wrote carries no "file:" prefix, so neither mark matched the bare
// history row and the same file was drawn twice: once as Continue, once as Opened (measured: two rows for one file).
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const n = Math.floor(Date.now() / 1000);
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'Lecture part 2.mp4|123456': 94 }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'Lecture part 2.mp4': { p: 2, t: n - 3600, d: 300 },
      'Old song.mp3': { p: 3, t: n - 7200, d: 180 }
    }));
  });
  await boot();
  await p.waitForFunction(() => document.querySelectorAll('#lpRecs505 .pl-item').length > 0, null, { timeout: 10000 }).catch(() => null);
  const view = await p.evaluate(() => ({
    rows: [...document.querySelectorAll('#lpRecs505 .pl-item')].map((li) => ({ name: (li.querySelector('.pl-name') || {}).textContent, sub: (li.querySelector('.rec-sub') || {}).textContent })),
    store: localStorage.getItem('vp-lphist.v1')
  }));
  assert.equal(view.rows.length, 2, 'one file with a saved place is one row, and the other file is its own: ' + JSON.stringify(view.rows));
  assert.equal(view.rows[0].name, 'Lecture part 2.mp4', 'the Continue row comes first: ' + JSON.stringify(view.rows));
  assert.ok(/^Continue from 1:34/.test(view.rows[0].sub), 'the Continue row keeps its place: ' + JSON.stringify(view.rows[0]));
  assert.ok(view.rows[0].sub.indexOf('31%') > -1, 'the Continue row still shows the percentage it reads from the history row: ' + JSON.stringify(view.rows[0]));
  assert.equal(view.rows[1].name, 'Old song.mp3', 'the file with no saved place keeps its own row: ' + JSON.stringify(view.rows));
  assert.ok(/Opened 3 times/.test(view.rows[1].sub), 'that row still counts its opens: ' + JSON.stringify(view.rows[1]));
  assert.ok(/"Lecture part 2\.mp4"/.test(view.store) && /"Old song\.mp3"/.test(view.store), 'folding the two rows did not delete anything from the store: ' + view.store);
  console.log('ok one file one row for legacy keys: ' + JSON.stringify(view.rows));
});
