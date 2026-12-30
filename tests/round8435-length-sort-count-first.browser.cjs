// "Sort by length" on the favourites and Watch later cards answered a one-row list with
// "Lengths are not learned yet - play a saved video once, then sort by length." That was false
// whenever the row carried its own length (the row shows it, is:short finds it) and useless either
// way: playing the video again cannot order a single row. Following the line left the screen exactly
// as it was, so the line named the wrong cause. The count is the cause that changes the screen, and
// it now speaks first, the way the A to Z chips on the same cards and the queue's length chip
// already do. The lengths sentence keeps the case it was written for: two or more rows, fewer than
// two lengths known. Round 8435.
const assert = require('node:assert/strict');
const row = (id, title, dur) => {
  const r = { id: (id + '0000abcdefghij').slice(0, 11), title: title, ts: Date.now() };
  if (dur) r.dur = dur;
  return r;
};
const LENGTHS = 'Lengths are not learned yet - play a saved video once, then sort by length.';
const COUNT_FAVS = 'Need at least 2 favourites with known lengths to sort.';
const COUNT_LATER = 'Need at least 2 videos with known lengths in Watch later to sort.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (lib) => {
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, lib);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);
  };
  const tap = async (id) => {
    const shown = await p.evaluate((bid) => {
      const b = document.getElementById(bid);
      const r = b.getBoundingClientRect();
      const vis = r.width > 0 && r.height > 0;
      b.click();
      return vis;
    }, id);
    assert.ok(shown, id + ' is on screen when it is tapped');
    await p.waitForTimeout(450);
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
  };
  const order = () => p.evaluate(() => {
    const o = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { favs: (o.favs || []).map((x) => x.id), later: (o.later || []).map((x) => x.id) };
  });

  // 1. One favourite, and its length is known: the count is the cause, not the lengths.
  await boot({ queue: [], hist: [], favs: [row('solo', 'solo clip', 300)], later: [] });
  const soloBefore = (await order()).favs;
  let toast = await tap('favSortLenBtn');
  assert.equal(toast, COUNT_FAVS, 'a one-row favourites list is told it needs two rows, not that the length is unknown (' + toast + ')');
  assert.notEqual(toast, LENGTHS, 'and not the lengths sentence, whose advice would leave the screen unchanged');
  assert.deepEqual((await order()).favs, soloBefore, 'the list is left alone');

  // 2. Same on Watch later, in its own words.
  await boot({ queue: [], hist: [], favs: [], later: [row('wait', 'wait clip', 300)] });
  toast = await tap('laterSortLenBtn');
  assert.equal(toast, COUNT_LATER, 'a one-row Watch later list is told it needs two rows (' + toast + ')');

  // 3. The case the lengths sentence was written for: two rows, only one length known.
  await boot({ queue: [], hist: [], favs: [row('known', 'known length', 300), row('unkn', 'unknown length')], later: [] });
  const twoBefore = (await order()).favs;
  assert.equal(twoBefore.length, 2, 'both favourites are seeded');
  toast = await tap('favSortLenBtn');
  assert.equal(toast, LENGTHS, 'two rows with one known length still gets the lengths sentence (' + toast + ')');
  assert.deepEqual((await order()).favs, twoBefore, 'and nothing is reordered');

  // 4. And the sort still sorts, in both directions.
  await boot({ queue: [], hist: [], favs: [row('long', 'long one', 600), row('shrt', 'short one', 120)], later: [] });
  toast = await tap('favSortLenBtn');
  assert.match(toast, /Favourites sorted: shortest first/, 'two known lengths sort shortest first (' + toast + ')');
  assert.deepEqual((await order()).favs, ['shrt0000abc', 'long0000abc'], 'and the shorter row is first');
  toast = await tap('favSortLenBtn');
  assert.match(toast, /Favourites sorted: longest first/, 'a second tap sorts longest first (' + toast + ')');
  assert.deepEqual((await order()).favs, ['long0000abc', 'shrt0000abc'], 'and the longer row is first');

  assert.deepEqual(errors, []);
  console.log('PASS a one-row list is told it needs two rows, the lengths sentence keeps its own case, and both directions still sort');
}).catch((e) => { console.error(e); process.exitCode = 1; });
