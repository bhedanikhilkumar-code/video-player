// "Pick search matches" read the whole queue, so with the queue's own Filter box open it picked rows
// the screen was hiding: the pick count said three over one visible row, and an emptied queue said
// "No queue videos match this search." while the matches sat behind the filter. It picks the rows the
// search leaves on screen now, the rule round 5669 gave the match chips.
// Round 5670.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t, d) => ({ id, title: t, dur: d });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Alpha one', 600), mk('qqqqqqqqqq2', 'Alpha two', 600), mk('qqqqqqqqqq3', 'Alpha three', 600)],
      hist: [], favs: [], later: [], qcur: null,
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => ({
    picked: (document.getElementById('qPickCount') || {}).textContent || '',
    shown: [...document.querySelectorAll('#queueList > li')].filter((li) => li.querySelector('.lib-open') && li.style.display !== 'none').length,
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));

  await p.evaluate(() => document.getElementById('qPickBtn').click());
  await p.waitForTimeout(400);
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  let st = await look();
  assert.equal(st.shown, 3, 'all three queue rows show with no filter (' + st.shown + ')');
  await p.evaluate(() => document.getElementById('qPickSearchBtn').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.match(st.picked, /3 picked/, 'with no filter it picks all three (' + st.picked + ')');

  // The queue's own Filter box now hides two of them.
  await p.fill('#qFilter297', 'one');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.shown, 1, 'the queue filter leaves one row on screen (' + st.shown + ')');
  await p.evaluate(() => document.getElementById('qPickSearchBtn').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.match(st.picked, /1 picked/, 'so the pick follows the one row on screen (' + st.picked + ')');

  // A filter that hides every match says so instead of claiming nothing matched.
  await p.fill('#qFilter297', 'zzz');
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('qPickSearchBtn').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.match(st.toast, /These filters are hiding every match\./, 'the emptied pick names the filter (' + st.toast + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Pick search matches follows the queue filter');
});
