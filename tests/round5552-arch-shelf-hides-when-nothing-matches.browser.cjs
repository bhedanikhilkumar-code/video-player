// The Archived shelf opens itself when a search finds something in it (round 393), but it
// stayed open with its heading over an empty list once the query stopped matching anything
// there - "Archived" with nothing under it while every other list kept its own empty row.
// With a query active and no archived match, the shelf and its heading now stay out of the
// way; they return when a query matches again or the box clears. Round 5552.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('aaaaaaaaaa1', 'Alpha one', 10)], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('ffffffffff1', 'Zebra parked', 30)]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const shelf = () => p.evaluate(() => {
    const ul = document.getElementById('archList388'), head = document.getElementById('lhArch388');
    const shown = (el) => !!el && !el.hidden && getComputedStyle(el).display !== 'none';
    return {
      list: shown(ul),
      head: shown(head),
      rows: ul && shown(ul) ? [...ul.children].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty')).length : 0,
      msg: document.getElementById('libSearchMsg').textContent.trim()
    };
  });

  // a query that matches the parked video opens the shelf
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(400);
  const hit = await shelf();
  assert.ok(hit.list && hit.head, 'a matching query opens the shelf with its heading');
  assert.equal(hit.rows, 1, 'and shows the parked row');

  // the same shelf must not sit open over nothing when the query stops matching it
  await p.fill('#libSearch', 'zzzqqq');
  await p.waitForTimeout(400);
  const miss = await shelf();
  assert.equal(miss.msg, 'Nothing matches. Try another word.', 'nothing matches anywhere (' + miss.msg + ')');
  assert.ok(!miss.list, 'the shelf list is out of the way when nothing in it matches');
  assert.ok(!miss.head, 'and so is its Archived heading');

  // a match again brings it back
  await p.fill('#libSearch', 'parked');
  await p.waitForTimeout(400);
  const back = await shelf();
  assert.ok(back.list && back.head, 'a new match brings the shelf and its heading back');
  assert.equal(back.rows, 1, 'with the parked row');

  // and clearing the box puts the shelf back to its closed resting state
  await p.fill('#libSearch', '');
  await p.waitForTimeout(400);
  const cleared = await shelf();
  assert.ok(!cleared.list && !cleared.head, 'clearing the box leaves the shelf closed as before');
  assert.equal(cleared.msg, '', 'and the summary line goes away');

  assert.deepEqual(errors, []);
  console.log('PASS the Archived shelf stays out of the way when a search has nothing for it');
});
