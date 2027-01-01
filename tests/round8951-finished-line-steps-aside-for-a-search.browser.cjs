// The finished line counts the whole history, deliberately (round 7570), so beside a search that
// showed two of four rows its "2 / 4 finished" read as the search's own count - two numbers under one
// word, 2 of 4 shown and 2 of 4 finished, about different fours. The stat badges already step aside
// while the box has text (round 5652) because they describe the library; this line does too now, and
// comes back with its own numbers when the box empties. A chip filter keeps the whole-history count,
// as round 7570 decided. Round 8951.
const assert = require('node:assert/strict');
const item = (id, title, done) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur: 600, ts: Date.now(), done });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, {
    queue: [], favs: [], later: [],
    hist: [item('h1', 'zebra one', true), item('h2', 'alpha two', false), item('h3', 'alpha three', true), item('h4', 'beta four', false)]
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const state = () => p.evaluate(() => {
    const vis = (el) => el && el.getBoundingClientRect().height > 0;
    const fin = document.getElementById('histFinLine');
    const rows = [...document.querySelectorAll('#histList li')].filter((li) => vis(li) && !li.querySelector('.lib-empty') && !li.classList.contains('hist-day'));
    return {
      finVisible: vis(fin),
      fin: fin ? (fin.textContent || '').replace(/\s+/g, ' ').trim() : '',
      rows: rows.length,
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim()
    };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(400);
  };

  const start = await state();
  assert.equal(start.rows, 4, 'all four history rows are on screen');
  assert.ok(start.finVisible, 'the finished line is there with no search');
  assert.match(start.fin, /finished$/, 'and it counts the history (' + start.fin + ')');

  // A search that shows half the history: the library-wide count steps aside.
  await type('alpha');
  const searched = await state();
  assert.equal(searched.rows, 2, 'the search shows two rows');
  assert.match(searched.msg, /Showing 2 of 4 matching rows/, 'and the search line counts what it shows (' + searched.msg + ')');
  assert.ok(!searched.finVisible, 'the finished line steps aside so two different fours are not read as one (' + searched.fin + ')');

  // Clearing the box brings it back with its own numbers.
  await type('');
  const cleared = await state();
  assert.ok(cleared.finVisible, 'clearing the box brings the finished line back');
  assert.equal(cleared.fin, start.fin, 'with the same whole-history count (' + cleared.fin + ')');

  // A chip filter keeps the whole-history count, which is what round 7570 decided.
  await p.evaluate(() => document.getElementById('histUnwBtn').click());
  await p.waitForTimeout(450);
  const chipped = await state();
  assert.equal(chipped.rows, 2, 'only unwatched stays on screen');
  assert.ok(chipped.finVisible, 'the finished line stays for a chip filter');
  assert.equal(chipped.fin, start.fin, 'and still counts the whole history (' + chipped.fin + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the finished line steps aside for a search and keeps its whole-history count for a chip filter');
}).catch((e) => { console.error(e); process.exitCode = 1; });
