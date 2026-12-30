// Round w27 (lane w27, library search): the headline counts the rows the list just drew, not the ones the word before it drew.
//
// Measured on the base with 31 favourites - two matching "mango", thirty matching "video" - and one queue row "Queue mango":
//
//   "mango"  -> "Showing 3 of 32 · Queue 1 · Favourites 2", three rows on screen   (true)
//   "video"  -> "Showing 1 of 3 · Favourites 30",           thirty rows on screen  (the lie: 1 of 3 above 30)
//   "video" again -> "Showing 30 of 32 · Favourites 30"                            (true - the second pass sees the rows)
//
// The favourites list draws only the rows that match the word (round 9882, capped at 150 by round 10910), so the pass that
// counts them was counting a list painted for the previous word. The headline's first number must be the number of rows the
// screen is showing; the cap note must name the same matches the list drew.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const favs = (n) => { const a = []; for (let i = 0; i < n; i++) a.push({ id: vid('f', i), title: 'Fav video ' + i, dur: (i % 5) * 60 + 60, ts: Date.now() - i * 60000 }); return a; };
  const bootWith = async (lib) => {
    await p.evaluate((lib) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, lib);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(300);
  };
  // What the screen says: the rows a person can see, and the sentence above them.
  const screen = () => p.evaluate(() => {
    const vis = (li) => li.getClientRects().length > 0 && li.offsetParent !== null;
    const rows = (sel) => Array.from(document.querySelectorAll(sel + ' .lib-item')).filter(vis).length;
    const msg = (document.querySelector('#libSearchMsg') || {}).textContent || '';
    const note = Array.from(document.querySelectorAll('#favList li')).filter(vis)
      .filter((li) => !li.classList.contains('lib-item')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()).join(' | ');
    return { msg: msg.replace(/\s+/g, ' ').trim(), rows: rows('#queueList') + rows('#favList') + rows('#laterList') + rows('#histList'),
      favRows: rows('#favList'), note };
  });
  const type = async (word) => {
    await p.evaluate((w) => { const b = document.querySelector('#libSearch'); b.value = w; b.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(1200);
    return screen();
  };
  const shownNumber = (msg) => { const m = /^Showing (\d+) of (\d+)/.exec(msg); return m ? Number(m[1]) : null; };

  // A: 31 favourites (over the 30-row fold) and one queue row that does not match "video".
  const lib = { favs: favs(31), queue: [{ id: 'qqqqqqqqqqq', title: 'Queue mango', dur: 600 }], later: [], hist: [], playlists: [] };
  lib.favs[3].title = 'Mango video';
  lib.favs[7].title = 'Another mango';
  await bootWith(lib);

  const a = await type('mango');
  console.log('A mango: ' + JSON.stringify(a));
  assert.equal(a.rows, 3, 'the first word draws the three rows that match it: ' + JSON.stringify(a));
  assert.equal(shownNumber(a.msg), 3, 'and the headline counts them: ' + JSON.stringify(a.msg));

  const b = await type('video');
  console.log('B video: ' + JSON.stringify(b));
  assert.equal(b.favRows, 30, 'the second word draws the thirty favourites that match it: ' + JSON.stringify(b));
  assert.equal(shownNumber(b.msg), b.rows, 'the headline counts the rows on the screen, not the word before it: '
    + JSON.stringify({ msg: b.msg, rowsOnScreen: b.rows }));

  // B: 400 favourites - the list draws its first 150 matches and says so; the headline must agree with both.
  const big = { favs: favs(400), queue: [], later: [], hist: [], playlists: [] };
  await bootWith(big);
  const c = await type('video');
  console.log('C 400 favourites: ' + JSON.stringify({ msg: c.msg, favRows: c.favRows, note: c.note }));
  assert.equal(c.favRows, 150, 'the favourites list draws its first 150 matches: ' + JSON.stringify(c));
  assert.equal(shownNumber(c.msg), c.rows, 'the headline counts the 150 rows it drew: ' + JSON.stringify({ msg: c.msg, rows: c.rows }));
  assert.match(c.note, /first 150 of 400 matches/, 'the list names the 400 matches it found: ' + JSON.stringify(c.note));
  assert.match(c.msg, /^Showing 150 of 400/, 'and the headline names the same 400, not the 150 rows it could draw: ' + JSON.stringify(c.msg));

  // C: a library under the fold was never affected - it keeps its true line.
  const small = { favs: favs(12), queue: [{ id: 'qqqqqqqqqqq', title: 'Queue mango', dur: 600 }], later: [], hist: [], playlists: [] };
  small.favs[3].title = 'Mango video';
  small.favs[7].title = 'Another mango';
  await bootWith(small);
  const d = await type('mango');
  const e = await type('video');
  console.log('D small: ' + JSON.stringify({ mango: d.msg, video: e.msg, rows: e.rows }));
  assert.equal(shownNumber(e.msg), e.rows, 'a list under the fold still counts what it shows: ' + JSON.stringify({ msg: e.msg, rows: e.rows }));

  // E: a sort repaints the list without a new word. The total is the size of the list in scope - a match the previous pass
  // counted must not join it a second time. Measured while building this round: with five favourites, "video", then Sort
  // A-Z, then "video is:short" read "Showing 2 of 8" on a first cut of the fix where the base reads "Showing 2 of 5".
  const five = { favs: [
    { id: vid('e', 1), title: 'Video Alpha', dur: 60, ts: Date.now() - 1000 },
    { id: vid('e', 2), title: 'Video Bravo', dur: 600, ts: Date.now() - 2000 },
    { id: vid('e', 3), title: 'Alpha Video', dur: 90, ts: Date.now() - 3000 },
    { id: vid('e', 4), title: 'Video Charlie', dur: 1200, ts: Date.now() - 4000 },
    { id: vid('e', 5), title: 'Zebra video', dur: 30, ts: Date.now() - 5000 }
  ], queue: [], later: [], hist: [], playlists: [] };
  await bootWith(five);
  const f1 = await type('video');
  await p.click('#favSortAzBtn');
  await p.waitForTimeout(900);
  const f2 = await type('video is:short');
  console.log('E sort then search: ' + JSON.stringify({ video: f1.msg, short: f2.msg, rows: f2.favRows }));
  assert.match(f2.msg, /of 5( |$)/, 'the total is the five favourites in scope after a sort, not a match counted twice: '
    + JSON.stringify(f2.msg));
  assert.equal(shownNumber(f2.msg), f2.favRows, 'and the first number is the rows the screen shows after a sort: '
    + JSON.stringify({ msg: f2.msg, rows: f2.favRows }));
});
