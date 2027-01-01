// Round 9786 (w2): saving 51 search matches as a playlist said "the other 1 were left out." The sentence next to it on the
// same line already branches for video/videos; this clause did not. Found by the plural sweep once it read the whole page
// instead of index.html alone - the sweep is a candidate finder, and this was the first candidate that was a real defect.
//
// Both sites are covered by the same shape, and this test drives the one a person reaches from the search box: 51 matches,
// save as playlist, read the line the card writes.
const assert = require('node:assert/strict');
const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const videos = Array.from({ length: 51 }, (_, i) => mk(i + 10, 'clip ' + i, 100));
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: videos, later: [] });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  // The name dialog is the app's own glass prompt; answering it is what the click would do.
  await p.evaluate(() => { window.vpAsk = function () { return Promise.resolve('Night'); }; });
  await p.evaluate(() => {
    const s = document.getElementById('libSearch');
    s.value = 'clip';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => { document.getElementById('libPlMatchBtn').click(); });
  await p.waitForTimeout(1200);

  const line = await p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.replace(/\s+/g, ' ').trim());
  assert.match(line, /with 50 videos\./, 'the line names the 50 that fitted: ' + line);
  assert.match(line, /the other 1 was left out\./, 'and the one that did not fit is singular: ' + line);
  assert.doesNotMatch(line, /the other 1 were left out\./, 'not "1 were": ' + line);

  assert.deepEqual(errors, []);
  console.log('PASS the one that did not fit reads as one');
}).catch((e) => { console.error(e); process.exitCode = 1; });
