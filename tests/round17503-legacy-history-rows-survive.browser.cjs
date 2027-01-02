// Round 17503 (w31): a history row an older build wrote keeps its place on the Recommended shelf. The store's reader called
// every key that is not "file:<name>|<size>|<modified>" junk, deleted it and wrote the cleaned map back once - so the first
// boot on a new build wiped a person's whole Recommended history, silently, while round 13391's own promise in the same
// bundle ("A row written before this round keeps its bare name") and the shelf's own reader (hist["file:" + k] || hist[k])
// both still understand those rows. Driven here with three legacy rows and one row nothing can read.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const n = Math.floor(Date.now() / 1000);
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'Lecture part 2.mp4': { p: 2, t: n - 3600, d: 300 },
      'Old song.mp3': { p: 3, t: n - 7200, d: 180 },
      'New clip.mp4': { p: 1, t: n - 1800, d: 60 },
      'garbage': 'not a row'
    }));
  });
  await boot();                                  // the boot that used to empty the store
  /* poll for the three rows so a failing run names the page instead of dying on a locator timeout */
  await p.waitForFunction(() => document.querySelectorAll('#lpRecs505 .pl-item').length >= 3, null, { timeout: 10000 }).catch(() => null);
  const view = await p.evaluate(() => ({
    store: localStorage.getItem('vp-lphist.v1'),
    rows: [...document.querySelectorAll('#lpRecs505 .pl-item')].map((li) => (li.querySelector('.pl-name') || {}).textContent),
    subs: [...document.querySelectorAll('#lpRecs505 .pl-item .rec-sub')].map((e) => (e.textContent || '').trim()),
    msg: (document.getElementById('lpRecsMsg505') || {}).textContent || ''
  }));
  assert.equal(view.rows.length, 3, 'the three rows the shelf can read are all drawn: ' + JSON.stringify(view));
  assert.ok(view.rows.includes('Old song.mp3') && view.rows.includes('New clip.mp4'), 'the rows an older build wrote survive the boot: ' + JSON.stringify(view.rows));
  assert.ok(view.rows.includes('Lecture part 2.mp4'), 'the row with a saved place is drawn too: ' + JSON.stringify(view.rows));
  assert.equal(/garbage/.test(view.rows.join('|')), false, 'a row nothing can read is not drawn: ' + JSON.stringify(view.rows));
  assert.ok(/Lecture part 2\.mp4/.test(view.store) && /Old song\.mp3/.test(view.store) && /New clip\.mp4/.test(view.store), 'the readable rows stay in the store: ' + view.store);
  assert.equal(/garbage/.test(view.store), false, 'the unreadable row is dropped from the store: ' + view.store);
  assert.match(view.msg, /Skipped 1 history row this app could not read/, 'the shelf says once that it skipped a row it could not read: ' + JSON.stringify(view.msg));
  console.log('ok legacy history rows survive: ' + JSON.stringify(view.rows) + ' | ' + JSON.stringify(view.msg));
});
