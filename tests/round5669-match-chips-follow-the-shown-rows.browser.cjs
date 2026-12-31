// The four search-match chips (Queue matches, Copy matches, Save matches as playlist, Watch later
// matches) pooled the stored lists, so a row a length or row filter was hiding still went into the
// queue, the clipboard or a new playlist - the toast said 3 under a summary that said 2. They follow
// the rows the search leaves on screen now, and when the filters are what emptied the pool they say
// so instead of toasting a number or claiming nothing matched.
// Round 5669.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t, d) => ({ id, title: t, dur: d });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [mk('favfavfav01', 'Alpha long', 600), mk('favfavfav02', 'Alpha mid', 120), mk('favfavfav03', 'Alpha short', 30)],
      hist: [], queue: [], later: [], qcur: null,
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const state = () => p.evaluate(() => ({
    len: (document.getElementById('favLenBtn304') || {}).textContent,
    shown: [...document.querySelectorAll('#favList > li')].filter((li) => li.querySelector('.lib-open') && li.style.display !== 'none').length,
    msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
    err: (document.getElementById('libError') || {}).textContent || '',
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));

  // Two of the three matches survive the "under 10 min" length chip; the 10-minute one does not.
  await p.evaluate(() => { document.getElementById('favLenBtn304').click(); });
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  let st = await state();
  assert.match(st.len, /under 10 min/, 'the length chip is on (' + st.len + ')');
  assert.equal(st.shown, 2, 'two rows are on screen (' + st.shown + ')');
  assert.match(st.msg, /Showing 2 of 2 (?:matching rows|videos)\.? · Favourites 2/, 'and the summary counts two (' + st.msg + ')');

  await p.evaluate(() => document.getElementById('libQueueMatchBtn').click());
  await p.waitForTimeout(700);
  st = await state();
  assert.equal(st.queue, 2, 'Queue matches queues exactly the rows on screen (' + st.queue + ')');
  assert.match(st.toast, /2 videos added to the queue/, 'and the toast says two, like the summary (' + st.toast + ')');

  // Copy matches copies the same two, not the hidden third.
  await p.evaluate(() => document.getElementById('libCopyMatchBtn').click());
  await p.waitForTimeout(600);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  const copied = String(clip || '').split('\n').filter((l) => l.trim()).length;
  assert.ok(copied === 2 || copied === 0, 'Copy matches copies two rows or the clipboard is unavailable here (' + copied + ')');

  // A filter that hides every match: the chip says so instead of acting on the hidden rows.
  await p.evaluate(() => { const b = document.getElementById('favLenBtn304'); b.click(); b.click(); }); // over 30 min
  await p.waitForTimeout(700);
  st = await state();
  assert.match(st.len, /over 30 min/, 'the length chip now hides every match (' + st.len + ')');
  assert.equal(st.shown, 0, 'nothing is on screen (' + st.shown + ')');
  const before = st.queue;
  await p.evaluate(() => document.getElementById('libQueueMatchBtn').click());
  await p.waitForTimeout(700);
  st = await state();
  assert.equal(st.queue, before, 'the chip adds nothing when the filters hid every match (' + st.queue + ')');
  assert.match(st.err, /These filters are hiding every match\./, 'and it says the filters are why (' + st.err + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the match chips follow the rows the search shows');
});
