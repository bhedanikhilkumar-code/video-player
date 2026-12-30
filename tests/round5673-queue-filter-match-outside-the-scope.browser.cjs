// With the scope narrowed to a list that does not hold the match, and the queue's own Filter box
// hiding the only match, the search line said "Nothing matches. Try another word." about a word that
// does match a saved video, and offered no way out: the "Search all lists" chip was hidden because the
// hidden queue row was counted as nowhere, and its tap would have landed on the same empty screen
// anyway. The line names the filter now, the chip appears, and its tap clears that box before it
// widens the scope.
// Round 5673.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const mk = (id, t, d) => ({ id, title: t, dur: d });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('queue000001', 'Alpha queued', 600)],
      later: [mk('later000002', 'Delta later', 600)],
      favs: [mk('favs0000002', 'Gamma favourite', 600)],
      hist: [mk('hist0000002', 'Delta hist', 600)],
      qcur: null,
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(700);

  const state = () => p.evaluate(() => {
    const vis = (sel) => [...document.querySelectorAll(sel + ' > li')].filter(li => li.style.display !== 'none' && li.offsetParent !== null && li.querySelector('.lib-open')).length;
    const chip = (id) => { const e = document.getElementById(id); if (!e || e.hidden || e.style.display === 'none' || e.offsetParent === null) return null; return e.textContent.trim(); };
    return {
      msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
      queue: vis('#queueList'),
      all: chip('libSearchAllBtn5551'),
      off: chip('libSearchLenOffBtn5556'),
      qf: (document.getElementById('qFilter297') || {}).value || '',
    };
  });

  // The queue's Filter box hides the only match, and the scope is narrowed away from the queue.
  await p.fill('#qFilter297', 'zzz');
  await p.waitForTimeout(400);
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="later"]'); if (b) b.click(); });
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  let st = await state();
  assert.equal(st.queue, 0, 'no queue row is on screen (' + st.queue + ')');
  // Round 9007 moved this assertion. It pinned the line above saying "Nothing matches while these filters
  // are on."; the settled rule since (round 9001) is that the surface sitting with the rows answers, so the
  // queue's own line says "No queue rows match." and the line above stays quiet rather than repeating it.
  const qmsg = await p.evaluate(() => { const e = document.getElementById('qFilterMsg297'); return e && e.offsetParent !== null ? e.textContent.trim() : ''; });
  assert.equal(qmsg, 'No queue rows match.', 'the queue names its own box (' + qmsg + ')');
  assert.equal(st.msg, '', 'and the line above does not repeat it (' + st.msg + ')');
  assert.ok(!/Try another word/.test(st.msg), 'and does not blame the word (' + st.msg + ')');
  assert.ok(st.all, 'the way out is offered (' + JSON.stringify(st.all) + ')');

  // One tap on it shows the match: it clears the queue filter and widens the scope.
  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(800);
  st = await state();
  assert.equal(st.qf, '', 'the tap cleared the queue filter (' + JSON.stringify(st.qf) + ')');
  assert.equal(st.queue, 1, 'and the matching queue row is on screen (' + st.queue + ')');
  assert.match(st.msg, /Queue 1/, 'the summary counts it (' + st.msg + ')');

  // In the queue's own scope the filter chip still answers, unchanged.
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="all"]'); if (b) b.click(); });
  await p.fill('#qFilter297', 'zzz');
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  st = await state();
  // Round 9007: the queue card is on screen here too, so its own line answers and the line above stays
  // quiet - the same rule as above, applied in the queue's own scope.
  const qmsg2 = await p.evaluate(() => { const e = document.getElementById('qFilterMsg297'); return e && e.offsetParent !== null ? e.textContent.trim() : ''; });
  assert.equal(qmsg2, 'No queue rows match.', 'in scope the queue names its own box (' + qmsg2 + ')');
  assert.equal(st.msg, '', 'and the line above stays quiet (' + st.msg + ')');
  assert.match(String(st.off || ''), /Clear the queue filter/, 'and the filter chip still answers it (' + st.off + ')');
  await p.evaluate(() => document.getElementById('libSearchLenOffBtn5556').click());
  await p.waitForTimeout(700);
  st = await state();
  assert.equal(st.queue, 1, 'its tap still shows the row (' + st.queue + ')');

  // A word that matches nothing at all still gets no chip and the plain line.
  await p.fill('#qFilter297', 'zzz');
  await p.fill('#libSearch', 'zzzz');
  await p.waitForTimeout(700);
  st = await state();
  assert.equal(st.all, null, 'no way-out chip for a word that matches nothing (' + JSON.stringify(st.all) + ')');
  assert.match(st.msg, /Nothing matches\. Try another word\./, 'and the plain line (' + st.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a queue filter hiding the only match outside the scope names itself and offers a way out');
});
