// The queue's "2 videos in queue" and Watch later's "Total length" count the whole list. Beside a
// search that shows one row of it they read as the search's own count - the same two numbers under
// one word as the finished line in round 8951. They follow the rule round 5652 set for the stat
// badges: a line that describes the list goes quiet while the search box has text, and comes back
// with its own numbers when the box empties. Round 8952.
const assert = require('node:assert/strict');
const item = (id, title, dur, done) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur, ts: Date.now(), done });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  // The history row for the first saved video is what lets Watch later's total know a length.
  const saved = item('l1', 'zebra saved', 600);
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(a.lib));
  }, {
    lib: {
      queue: [item('q1', 'zebra clip', 600), item('q2', 'alpha clip', 900)],
      hist: [saved],
      favs: [],
      later: [saved, item('l2', 'beta saved', 1200)]
    }
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const state = () => p.evaluate(() => {
    const vis = (el) => el && el.getBoundingClientRect().height > 0;
    const t = (id) => { const e = document.getElementById(id); return e && vis(e) ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
    const rows = (id) => [...document.querySelectorAll('#' + id + ' li')].filter((li) => vis(li) && !li.querySelector('.lib-empty')).length;
    return {
      queueTime: t('queueTime'), laterTime: t('laterTime'),
      qRows: rows('queueList'), lRows: rows('laterList'),
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim()
    };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(400);
  };

  const start = await state();
  assert.ok(start.queueTime, 'the queue total is on screen with no search (' + start.queueTime + ')');
  assert.ok(start.laterTime, 'and Watch later has a total (' + start.laterTime + ')');

  // A search that shows one row of each: both whole-list lines step aside.
  await type('zebra');
  const searched = await state();
  assert.equal(searched.qRows, 1, 'one queue row is on screen');
  assert.equal(searched.lRows, 1, 'and one saved row');
  assert.match(searched.msg, /Showing 3 of 5 matching rows\. \u00b7 Queue 1 \u00b7 Watch later 1/, 'the search line counts what it shows (' + searched.msg + ')');
  assert.equal(searched.queueTime, null, 'the queue total steps aside for a search (' + searched.queueTime + ')');
  assert.equal(searched.laterTime, null, 'and so does the Watch later total (' + searched.laterTime + ')');

  // Clearing the box brings both back with their own numbers.
  await type('');
  const cleared = await state();
  assert.equal(cleared.queueTime, start.queueTime, 'clearing brings the queue total back unchanged (' + cleared.queueTime + ')');
  assert.equal(cleared.laterTime, start.laterTime, 'and the Watch later total (' + cleared.laterTime + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue total and the Watch later total step aside for a search and come back with their own numbers');
}).catch((e) => { console.error(e); process.exitCode = 1; });
