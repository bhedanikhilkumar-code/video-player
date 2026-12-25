// The Continue watching card's "Total left: 28 min · 3 videos · done by ..." counts the card's rows.
// Beside a search that showed one of the three it promised a finish time for videos that were not on
// screen - the last of the list-describing lines to be swept (rounds 8951 and 8952 did the finished
// line, the queue total and the Watch later total). It goes quiet while the search box has text and
// comes back with its own numbers when the box empties. The card's own rule still hides it while
// fewer than two rows wait, where the per-row lines answer the question. Round 8953.
const assert = require('node:assert/strict');
const part = (id, title, dur, t) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur, t, ts: Date.now() });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (hist) => {
    await p.evaluate((h) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h }));
    }, hist);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };
  const state = () => p.evaluate(() => {
    const vis = (el) => el && el.getBoundingClientRect().height > 0;
    const el = document.getElementById('contTime');
    const rows = [...document.querySelectorAll('#continueList li')].filter((li) => vis(li));
    return {
      contTime: el && vis(el) ? (el.textContent || '').replace(/\s+/g, ' ').trim() : null,
      rows: rows.length,
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim()
    };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(400);
  };

  await boot([part('h1', 'zebra part one', 600, 120), part('h2', 'alpha part two', 900, 300), part('h3', 'beta part three', 1200, 600)]);
  const start = await state();
  assert.equal(start.rows, 3, 'three half-watched videos wait in the card');
  assert.ok(start.contTime, 'the total is on screen with no search (' + start.contTime + ')');
  assert.match(start.contTime, /3 videos/, 'and counts the card (' + start.contTime + ')');

  // A search that leaves one of the three: the card's total steps aside.
  await type('zebra');
  const searched = await state();
  assert.equal(searched.rows, 1, 'the search leaves one row');
  assert.match(searched.msg, /Continue watching 1/, 'and the search line counts it (' + searched.msg + ')');
  assert.equal(searched.contTime, null, 'the card total steps aside rather than promise a finish time for hidden videos (' + searched.contTime + ')');

  await type('');
  const cleared = await state();
  assert.equal(cleared.contTime, start.contTime, 'clearing the box brings it back unchanged (' + cleared.contTime + ')');

  // The card's own rule is untouched: one row waiting needs no total.
  await boot([part('h1', 'zebra part one', 600, 120)]);
  const one = await state();
  assert.equal(one.rows, 1, 'one half-watched video');
  assert.equal(one.contTime, null, 'and no total, as the card has always decided (' + one.contTime + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Continue watching total steps aside for a search and still stays out of the way for a single row');
}).catch((e) => { console.error(e); process.exitCode = 1; });
