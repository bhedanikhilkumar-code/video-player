// Round w27 (lane w27, library filters): the two filter chips keep their numbers, with and without a search.
//
// Measured true on the tip (5996af0, 2026-12-25) with five favourites - A, B, C unwatched, D and E already watched - and a
// rating of 4 on B and 5 on D:
//
//   base                     5 rows, both chips "off" (aria-pressed false)
//   Only unwatched           A, B, C - the two watched rows gone, the chip reads "on" and aria-pressed true
//   + the word "video"       three favourite rows, and the headline reads "Showing 5 of 5 - Favourites 3 - History 2": the
//                            two watched rows are still in the library and still match the word, they are only hidden by
//                            the chip, and the number counts the rows on the screen, not the chip's filter
//   + Only rated             B alone, "Showing 3 of 3 - Favourites 1 - History 2"
//   search cleared           B alone
//   Only unwatched off       B and D (the two rated rows)
//   both off                 all five rows back
//
// Nothing here was broken. The guard exists because a chip that hides rows and a headline that counts rows are two
// different sentences about the same list, and a later round can make them disagree quietly.
// Shown able to fail: seed D as unwatched instead of watched and the "Only unwatched" assertion reports four rows where it
// expects three.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const favs = ['A video', 'B video', 'C video', 'D video', 'E video'].map((t, i) => ({ id: 'f' + String(i).repeat(10), title: t, dur: 300 + i, ts: now - i * 1000 }));
  const hist = [favs[3], favs[4]].map((f) => ({ id: f.id, title: f.title, dur: f.dur, ts: now - 60e3, t: 0, done: true }));
  const rates = {}; rates[favs[1].id] = 4; rates[favs[3].id] = 5;
  await p.evaluate(([favs, hist, rates]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later: [], hist }));
    localStorage.setItem('vp-rate.v1', JSON.stringify(rates));
  }, [favs, hist, rates]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(600);

  const screen = () => p.evaluate(() => {
    const vis = (li) => li.getClientRects().length > 0 && li.offsetParent !== null;
    const count = (sel) => Array.from(document.querySelectorAll(sel)).filter(vis).length;
    const titles = Array.from(document.querySelectorAll('#favList .lib-item')).filter(vis)
      .map((li) => (li.getAttribute('data-vid') || '?').slice(0, 4));
    const msg = document.querySelector('#libSearchMsg');
    const chip = (id) => {
      const b = document.getElementById(id);
      return b ? { text: (b.textContent || '').replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed') } : null;
    };
    return { favRows: count('#favList .lib-item'), histRows: count('#histList .lib-item'), titles,
      msg: msg ? (msg.textContent || '').replace(/\s+/g, ' ').trim() : '', unw: chip('favUnwBtn'), rated: chip('favRatedBtn') };
  });
  const search = async (v) => {
    await p.evaluate((v) => { const b = document.getElementById('libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(900);
  };
  const click = async (id) => { await p.click('#' + id); await p.waitForTimeout(800); };
  const shownNumber = (msg) => { const m = /^Showing (\d+) of (\d+)/.exec(msg); return m ? Number(m[1]) : null; };

  const base = await screen();
  console.log('base: ' + JSON.stringify(base));
  assert.equal(base.favRows, 5, 'five favourites to start with: ' + JSON.stringify(base));
  assert.match(base.unw.text, /Only unwatched: off/, 'the chip says off: ' + JSON.stringify(base.unw));
  assert.equal(base.unw.pressed, 'false', 'and reports itself not pressed: ' + JSON.stringify(base.unw));

  await click('favUnwBtn');
  const unw = await screen();
  console.log('only unwatched: ' + JSON.stringify(unw));
  assert.equal(unw.favRows, 3, 'the two watched rows are gone: ' + JSON.stringify(unw));
  assert.match(unw.unw.text, /Only unwatched: on/, 'and the chip says on: ' + JSON.stringify(unw.unw));
  assert.equal(unw.unw.pressed, 'true', 'and reports itself pressed: ' + JSON.stringify(unw.unw));

  await search('video');
  const withWord = await screen();
  console.log('+ video: ' + JSON.stringify(withWord));
  assert.equal(withWord.favRows, 3, 'the word does not bring the hidden rows back: ' + JSON.stringify(withWord));
  assert.equal(shownNumber(withWord.msg), withWord.favRows + withWord.histRows,
    'the headline counts the rows on the screen across the lists, not the chip\'s filter: '
    + JSON.stringify({ msg: withWord.msg, fav: withWord.favRows, hist: withWord.histRows }));

  await click('favRatedBtn');
  const both = await screen();
  console.log('+ only rated: ' + JSON.stringify(both));
  assert.equal(both.favRows, 1, 'one row is both unwatched and rated: ' + JSON.stringify(both));
  assert.equal(shownNumber(both.msg), both.favRows + both.histRows, 'and the headline still counts what is on the screen: '
    + JSON.stringify({ msg: both.msg, fav: both.favRows, hist: both.histRows }));

  await search('');
  const cleared = await screen();
  console.log('search cleared: ' + JSON.stringify(cleared));
  assert.equal(cleared.favRows, 1, 'the two chips together leave one row: ' + JSON.stringify(cleared));

  await click('favUnwBtn');
  const ratedOnly = await screen();
  console.log('unwatched off: ' + JSON.stringify(ratedOnly));
  assert.equal(ratedOnly.favRows, 2, 'the two rated rows, watched or not: ' + JSON.stringify(ratedOnly));

  await click('favRatedBtn');
  const off = await screen();
  console.log('both off: ' + JSON.stringify(off));
  assert.equal(off.favRows, 5, 'and with both chips off the five rows are back: ' + JSON.stringify(off));
  assert.match(off.rated.text, /Only rated: off/, 'the rated chip says off: ' + JSON.stringify(off.rated));
  console.log('w27: the filter chips and the headline agree at every step');
}).catch((e) => { console.error('GUARD-FAIL', (e && e.message) || e); process.exit(1); });
