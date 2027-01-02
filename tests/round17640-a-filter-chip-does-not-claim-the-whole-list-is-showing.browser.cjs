// Round 17640 (lane w11): a favourites filter chip that is turned off says the whole list is showing even when another
// filter on the same card still hides rows.
//
// The card carries three narrowing chips - Only unwatched, Only rated, Hide shorts - and each one's off message was the
// "everything is showing" line, written as if it were the only filter on the card. Measured on the base with Only rated
// and Only unwatched both on: turning Only unwatched off left four of eight favourites hidden behind Only rated and said
// "Showing all saved videos." The chip's answer is now whatever filter still narrows the card.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const mk = (n, tag, dur) => Array.from({ length: n }, (_, i) => ({ id: (tag + i).padEnd(11, 'x').slice(0, 11), title: tag + ' ' + i, dur: dur }));
  const favs = mk(6, 'fav', 300).concat(mk(2, 'sht', 30));
  const hist = [favs[2], favs[5]].map((x) => ({ id: x.id, title: x.title, ts: Date.now(), t: 300, dur: 300, done: true }));
  const rates = {};
  rates[favs[1].id] = 5; rates[favs[2].id] = 4; rates[favs[3].id] = 2; rates[favs[5].id] = 3;
  await p.evaluate(({ f, h, r }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: f, later: [], hist: h, playlists: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify(r));
  }, { f: favs, h: hist, r: rates });
  await boot();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const rows = () => Array.prototype.filter.call(document.querySelectorAll('#favList li'), (li) => li.getClientRects().length > 0).length;
    const said = () => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : ''; };
    const click = async (id) => { document.getElementById(id).click(); await wait(650); };
    const res = {};
    res.total = document.querySelectorAll('#favList li').length;
    await click('favRatedBtn');
    await click('favUnwBtn');
    res.bothRows = rows();
    await click('favUnwBtn');
    res.rows = rows();
    res.said = said();
    await click('favRatedBtn');
    res.rowsOff = rows();
    res.saidOff = said();
    await click('favRatedBtn');
    await click('favShortsBtn');
    await click('favRatedBtn');
    res.rowsShorts = rows();
    res.saidShorts = said();
    return res;
  });
  assert.ok(out.rows < out.total, 'with Only rated still on, turning Only unwatched off still hides rows (' + out.rows + ' of ' + out.total + ' showing)');
  assert.notEqual(out.said, 'Showing all saved videos.', 'a chip that turns one filter off must not claim all saved videos are showing while another filter hides ' + (out.total - out.rows) + ' of ' + out.total + ' - it said "' + out.said + '"');
  assert.equal(out.said, 'Showing only rated favourites.', 'the off message names the filter that still narrows the card (said "' + out.said + '")');
  assert.equal(out.rowsOff, out.total, 'with every filter off the whole list is back (' + out.rowsOff + ' of ' + out.total + ')');
  assert.equal(out.saidOff, 'Showing all saved videos.', 'and then the chip does say the whole list is showing (said "' + out.saidOff + '")');
  assert.ok(out.rowsShorts < out.total, 'with Hide shorts still on, turning Only rated off still hides rows (' + out.rowsShorts + ' of ' + out.total + ' showing)');
  assert.equal(out.saidShorts, 'Short clips hidden in favourites.', 'the off message names the shorts filter that still hides rows (said "' + out.saidShorts + '")');
  console.log('PASS a favourites filter chip names the filter that still hides rows (' + out.rows + ' of ' + out.total + ' showing, said "' + out.said + '"; shorts: ' + out.rowsShorts + ' of ' + out.total + ', said "' + out.saidShorts + '")');
});
