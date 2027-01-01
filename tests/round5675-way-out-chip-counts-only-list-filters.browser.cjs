// The way-out chip beside the library search counted the playlist videos-box length filter (vp-pllen.v1)
// as one of the library's own filters. That filter hides rows inside an open playlist's videos box, never
// a row of the lists the summary counts, so with it on and the queue's Filter box hiding the only match
// the chip said "Turn off the filters" - plural, for one filter that was hiding anything - and its tap
// reset the person's playlist videos-box choice along with the queue filter.
// Round 5675.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const mk = (id, t, d) => ({ id, title: t, dur: d });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('queue000001', 'Alpha queued', 600)], later: [], favs: [], hist: [], qcur: null,
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [mk('studyitem01', 'Algebra lesson', 600)] }]));
    localStorage.setItem('vp-pllen.v1', 'u10');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(800);

  // The queue's Filter box hides the only match. The playlist videos-box filter is on too, but it is not
  // what hid anything here.
  await p.fill('#qFilter297', 'zzz');
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(800);
  let st = await p.evaluate(() => ({
    chip: (document.getElementById('libSearchLenOffBtn5556') || {}).textContent,
    msg: (document.getElementById('libSearchMsg') || {}).textContent,
  }));
  // Round 9007 moved this assertion: the queue's own line answers when its filter box is the whole reason,
  // so the line above stays quiet instead of naming the filters a second time. What this round is about -
  // the way-out chip counting only the filters that can hide a library row - is unchanged below.
  const qmsg = await p.evaluate(() => { const e = document.getElementById('qFilterMsg297'); return e && e.offsetParent !== null ? e.textContent.trim() : ''; });
  assert.equal(qmsg, 'No queue rows match.', 'the queue names its own box (' + qmsg + ')');
  assert.equal(st.msg, '', 'and the line above stays quiet (' + st.msg + ')');
  assert.equal(st.chip, 'Clear the queue filter', 'the chip names the one filter that hid the match (' + st.chip + ')');

  // Its tap clears that box and leaves the playlist videos-box filter alone.
  await p.evaluate(() => document.getElementById('libSearchLenOffBtn5556').click());
  await p.waitForTimeout(800);
  st = await p.evaluate(() => ({
    pllen: localStorage.getItem('vp-pllen.v1'),
    qf: (document.getElementById('qFilter297') || {}).value,
    rows: [...document.querySelectorAll('#queueList > li')].filter(li => li.style.display !== 'none' && li.offsetParent !== null && li.querySelector('.lib-open')).length,
    msg: (document.getElementById('libSearchMsg') || {}).textContent,
  }));
  assert.equal(st.qf, '', 'the queue filter is cleared (' + JSON.stringify(st.qf) + ')');
  assert.equal(st.rows, 1, 'and the match is on screen (' + st.rows + ')');
  assert.equal(st.pllen, 'u10', 'the playlist videos-box length filter is untouched (' + st.pllen + ')');

  // A real library length filter still counts and is still turned off.
  await p.evaluate(() => { localStorage.setItem('vp-favlen.v1', 'u10'); window.dispatchEvent(new StorageEvent('storage', { key: 'vp-favlen.v1' })); });
  await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1'));
    lib.favs = [{ id: 'favs0000001', title: 'Alpha favourite', dur: 600 }];
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-library.v1' }));
  });
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(900);
  st = await p.evaluate(() => ({
    chip: (document.getElementById('libSearchLenOffBtn5556') || {}).textContent,
    msg: (document.getElementById('libSearchMsg') || {}).textContent,
  }));
  assert.match(String(st.chip || ''), /Turn off length filters/, 'a library length filter still counts (' + st.chip + ')');
  await p.evaluate(() => document.getElementById('libSearchLenOffBtn5556').click());
  await p.waitForTimeout(800);
  st = await p.evaluate(() => ({ favlen: localStorage.getItem('vp-favlen.v1'), pllen: localStorage.getItem('vp-pllen.v1') }));
  assert.equal(st.favlen, 'all', 'and its tap turns it off (' + st.favlen + ')');
  assert.equal(st.pllen, 'u10', 'still leaving the playlist videos-box filter alone (' + st.pllen + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the way-out chip counts only the filters that can hide a library row');
});
