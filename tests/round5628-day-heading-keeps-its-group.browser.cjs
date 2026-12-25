// Recently watched groups its rows under Today / Yesterday / date headings. A search hid every heading whenever
// the box had any text (round 213), which was right when the word emptied a group and wrong when it did not: searching
// for one video from today left that row on screen with no Today label above it, sitting between yesterday's rows and
// the next heading, so the row looked like it belonged to the day before. A heading now hides only when every row in
// its own group is hidden, and a word that matches nothing still hides them all. Round 5628.
//
// This test used to pin the number of headings the fixture produced ("two"), which was only true when the clock was far
// enough from local midnight: the old fixture placed its "yesterday" rows two hours before the same time yesterday, so
// run at 01:51 the second row fell on the day before and the list honestly drew three headings - Today, Yesterday and
// Sun, Dec 13 - with the test's own 12-character slice cutting the heading's chip text into the label ("Sun, Dec 13Q").
// The fixture now seeds local noon for each day, and the test states what "keeps its group" means instead of how many
// groups the fixture happened to make: every heading covers one day, no two headings share a day, every row sits under
// the heading for its own day, and a search hides a heading only when its own day has nothing left on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seeded = await p.evaluate(() => {
    const at = back => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return d.getTime(); };
    const mk = (id, t, ts) => ({ id, title: t, ts, dur: 600 });
    const rows = [
      mk('aaaaaaaaaa1', 'Alpha today', at(0)),
      mk('bbbbbbbbb01', 'Bravo today', at(0) - 60000),
      mk('cccccccccc1', 'Charlie yesterday', at(1)),
      mk('dddddddddd1', 'Delta yesterday', at(1) - 60000),
      mk('eeeeeeeeee1', 'Echo two days ago', at(2))
    ];
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: rows }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histGroup: true, histGrouped478: true }));
    return rows.map(r => ({ id: r.id, day: new Date(r.ts).toDateString() }));
  });
  const dayOf = {};
  seeded.forEach(r => { dayOf[r.id] = r.day; });

  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(600);

  // Walk the list the way a person reads it: each row, and the heading it sits under. The heading's own label is its
  // first span - the chips beside it ("Queue this day" and friends) are not part of the day.
  const read = () => p.evaluate(() => {
    const ul = document.getElementById('histList');
    const rows = [], heads = [];
    let head = null;
    for (const li of ul.children) {
      const shown = li.style.display !== 'none';
      if (li.classList.contains('hist-day')) {
        const span = li.querySelector('span');
        const label = span ? span.textContent.trim() : li.textContent.trim();
        if (shown) heads.push(label);
        head = shown ? label : null;
        continue;
      }
      if (!shown) continue;
      rows.push({ vid: li.getAttribute('data-vid') || '', head: head, text: li.textContent.trim().split('Length')[0].trim() });
    }
    return { rows, heads };
  });

  const checkGrouping = (state, label) => {
    // every heading covers one day, and no two headings share a day
    const daysByHead = {};
    state.rows.forEach(r => { (daysByHead[r.head] = daysByHead[r.head] || new Set()).add(dayOf[r.vid]); });
    Object.keys(daysByHead).forEach(h => {
      assert.equal(daysByHead[h].size, 1, label + ': the heading ' + JSON.stringify(h) + ' covers one day, got ' + JSON.stringify([...daysByHead[h]]));
    });
    // the same day never appears under two headings
    const headByDay = {};
    Object.keys(daysByHead).forEach(h => { [...daysByHead[h]].forEach(d => { headByDay[d] = headByDay[d] || new Set(); headByDay[d].add(h); }); });
    Object.keys(headByDay).forEach(d => {
      assert.equal(headByDay[d].size, 1, label + ': the day ' + d + ' has one heading, got ' + JSON.stringify([...headByDay[d]]));
    });
    // every visible heading has rows under it, and there is exactly one heading per visible day
    assert.equal(state.heads.length, Object.keys(headByDay).length, label + ': one heading per visible day (' + JSON.stringify(state.heads) + ')');
    state.rows.forEach(r => assert.ok(r.head, label + ': the row ' + JSON.stringify(r.text) + ' sits under a heading'));
  };

  const all = await read();
  assert.equal(all.rows.length, 5, 'every seeded row is on screen: ' + JSON.stringify(all.rows.map(r => r.text)));
  assert.equal(all.heads.length, 3, 'three days, three headings: ' + JSON.stringify(all.heads));
  assert.deepEqual(all.heads.slice(0, 2), ['Today', 'Yesterday'], 'the two nearest days are named: ' + JSON.stringify(all.heads));
  checkGrouping(all, 'unsearched');

  // A search keeps the heading of the day that still has a row, and hides the others.
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(500);
  const alpha = await read();
  assert.deepEqual(alpha.rows.map(r => r.text), ['Alpha today'], 'the search finds the one row: ' + JSON.stringify(alpha.rows));
  assert.deepEqual(alpha.heads, ['Today'], 'and keeps the Today heading it belongs to: ' + JSON.stringify(alpha.heads));
  checkGrouping(alpha, 'alpha');

  await p.fill('#libSearch', 'charlie');
  await p.waitForTimeout(500);
  const charlie = await read();
  assert.deepEqual(charlie.rows.map(r => r.text), ['Charlie yesterday'], 'the yesterday row is found: ' + JSON.stringify(charlie.rows));
  assert.deepEqual(charlie.heads, ['Yesterday'], 'and keeps the Yesterday heading: ' + JSON.stringify(charlie.heads));
  checkGrouping(charlie, 'charlie');

  await p.fill('#libSearch', 'echo');
  await p.waitForTimeout(500);
  const echo = await read();
  assert.deepEqual(echo.rows.map(r => r.text), ['Echo two days ago'], 'a row from the oldest day is found: ' + JSON.stringify(echo.rows));
  assert.equal(echo.heads.length, 1, 'and keeps exactly its own day heading: ' + JSON.stringify(echo.heads));
  assert.ok(echo.heads[0] !== 'Today' && echo.heads[0] !== 'Yesterday', 'which is a dated heading, not a named one: ' + JSON.stringify(echo.heads));
  checkGrouping(echo, 'echo');

  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  const none = await read();
  assert.equal(none.rows.length, 0, 'a word nothing matches shows no rows');
  assert.deepEqual(none.heads, [], 'and no headings rather than empty groups: ' + JSON.stringify(none.heads));
  assert.match(await p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim()), /Nothing matches/, 'the message says nothing matched');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(500);
  const cleared = await read();
  assert.deepEqual(cleared.heads, all.heads, 'clearing the box brings every heading back: ' + JSON.stringify(cleared.heads));
  checkGrouping(cleared, 'cleared');

  assert.deepEqual(errors, []);
  console.log('PASS every day heading covers one day and keeps the rows of that day, searched or not');
}).catch(e => { console.error(e); process.exitCode = 1; });
