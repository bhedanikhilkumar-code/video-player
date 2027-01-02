// Round 9007: the queue has two boxes that can empty it - the library search and its own "Filter the
// queue" box. When the filter box alone hid every row, its own line said "No queue rows match." and the
// line above said "Nothing matches while these filters are on." in the same breath: one fact, two answers.
// The same rule the playlists card settled in round 9001 applies here - the box that sits with the rows
// answers, and the summary above it stays quiet.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const row = (id, t) => ({ id, title: t, dur: 900, ts: 1 });
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], later: [], hist: [],
      queue: [row('dQw4w9WgXcQ', 'alpha one'), row('dQw4w9WgXc2', 'alpha two'), row('dQw4w9WgXc3', 'bravo three')]
    }));
  });
  await boot();
  const look = () => p.evaluate(() => ({
    queue: (document.getElementById('qFilterMsg297') || {}).textContent.trim(),
    line: (document.getElementById('libSearchMsg') || {}).textContent.trim(),
    rows: [...document.querySelectorAll('#queueList > *')].filter((x) => x.offsetParent !== null).length
  }));

  // The filter box alone hides every row, with a search word that matches some of them.
  await p.fill('#qFilter297', 'zzz');
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  let st = await look();
  assert.equal(st.rows, 0, 'nothing is on screen (' + JSON.stringify(st) + ')');
  assert.equal(st.queue, 'No queue rows match.', 'the queue names its own box (' + st.queue + ')');
  assert.equal(st.line, '', 'and the line above does not repeat it (' + st.line + ')');

  // The word is the cause: the queue box matches rows, the search hides them, so the line speaks.
  await p.fill('#qFilter297', 'alpha');
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.rows, 0, 'nothing is on screen (' + JSON.stringify(st) + ')');
  assert.equal(st.line, 'Nothing matches. Try another word.', 'the line names the word (' + st.line + ')');

  // Both boxes, the filter box keeping a row the search does not match: both are the reason.
  await p.fill('#qFilter297', 'bravo');
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.queue, '0 of 3 shown', 'the queue reports what its own box left (' + st.queue + ')');
  assert.equal(st.line, 'Nothing matches while these filters are on.', 'and the line names the filters (' + st.line + ')');
  console.log('PASS the queue filter box answers alone when it is the whole reason');
}).catch((e) => { console.error(e); process.exitCode = 1; });
