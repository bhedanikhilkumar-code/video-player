// Round 12992 (w3-storage): a saved place is keyed "file:<name>|<size>|<modified>", but the Recommended shelf read the name as
// everything before the first bar. So one file appeared twice - a Continue row titled with the raw key and a Played row -
// and hiding the Played row left the place behind, so a hidden file stayed on the shelf.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'video.mp4': { p: 2, t: Date.now(), d: 600 } }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'file:video.mp4|12345|1797750000000': { t: 210, a: Date.now() } }));
  });
  const rows = () => p.evaluate(() => {
    const list = document.getElementById('lpRecsList505');
    return [...list.querySelectorAll('li')].map(li => li.textContent.trim());
  });
  await seed();
  await boot();
  await p.waitForTimeout(800);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^skip$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(700);
  const a = await rows();
  assert.equal(a.length, 1, 'one file with a saved place is one row, not a Continue row and a Played row; it reads ' + JSON.stringify(a));
  assert.ok(!/file:/.test(a[0]), 'the row is titled with the file name, not with the store key; it reads ' + JSON.stringify(a[0]));
  assert.ok(/video\.mp4/.test(a[0]), 'and that name is the file the person opened; it reads ' + JSON.stringify(a[0]));
  assert.ok(/Continue from 3:30/.test(a[0]), 'the row keeps the place it was showing; it reads ' + JSON.stringify(a[0]));
  assert.ok(/35%/.test(a[0]), 'and now carries the share of the file that is done, which needs the history row it could not find before; it reads ' + JSON.stringify(a[0]));

  // hiding the row must take the place with it, or the file stays on the shelf while the note says it is hidden
  await p.evaluate(() => {
    const list = document.getElementById('lpRecsList505');
    const b = [...list.querySelectorAll('button')].find(x => /hide/i.test((x.getAttribute('aria-label') || '') + x.textContent));
    if (b) b.click();
  });
  await p.waitForTimeout(900);
  const b = await rows();
  const left = await p.evaluate(() => ({ hist: localStorage.getItem('vp-lphist.v1'), pos: localStorage.getItem('vp-lp-pos.v1'), msg: (document.getElementById('lpRecsMsg505') || {}).textContent }));
  assert.equal(b.length, 0, 'a hidden file leaves the shelf; it reads ' + JSON.stringify(b) + ' with ' + JSON.stringify(left));
  assert.deepEqual(JSON.parse(left.pos || '{}'), {}, 'and its saved place goes with it; the store reads ' + left.pos);
  assert.deepEqual(JSON.parse(left.hist || '{}'), {}, 'and so does its history row; the store reads ' + left.hist);
  assert.deepEqual(errors, []);
  console.log('PASS the shelf reads a place by its file name: one row ' + JSON.stringify(a[0]) + ', and hiding it leaves ' + b.length + ' rows');
}).catch(error => { console.error(error); process.exitCode = 1; });
