// Round 17643 (lane w11): the Watch later and Recently watched filter chips say the whole list is showing when they are
// turned off, even when another filter on the same card still hides rows.
//
// Each card carries narrowing chips - Only unwatched, Only rated, Hide shorts - and each one's off message was the
// "everything is showing" line, written as if it were the only filter on the card. Measured on the base with eight rows
// and Only rated plus Only unwatched both on: turning Only unwatched off left four of eight rows hidden and said "Showing
// all saved videos." (Watch later) and "Showing all history." (Recently watched). The off answer now names whatever
// filter still narrows the card.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const mk = (n, tag, dur) => Array.from({ length: n }, (_, i) => ({ id: (tag + i).padEnd(11, 'x').slice(0, 11), title: tag + ' ' + i, dur: dur }));
  const later = mk(6, 'lat', 300).concat(mk(2, 'lsh', 30));
  const hist = mk(6, 'his', 300).concat(mk(2, 'hsh', 30)).map((x, i) => ({ id: x.id, title: x.title, ts: Date.now() - i * 1000, t: 0, dur: x.dur, done: false }));
  const rates = {};
  [later[1], later[2], later[3], later[5], hist[1], hist[2], hist[3], hist[5]].forEach((x, i) => { rates[x.id] = [5, 4, 2, 3, 5, 4, 2, 3][i]; });
  // two rows on each card count as watched: the same rows that are rated
  const watched = [later[2].id, later[5].id];
  hist.forEach((r) => { if (r.id === hist[2].id || r.id === hist[5].id) r.done = true; });
  const histRows = hist.map((r) => ({ id: r.id, title: r.title, ts: r.ts, t: 0, dur: r.dur, done: r.done }));
  await p.evaluate(({ l, h, r, w }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: l, hist: h, playlists: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify(r));
    localStorage.setItem('vp-watched.v1', JSON.stringify(w));
  }, { l: later, h: histRows, r: rates, w: watched });
  await boot();
  await p.waitForTimeout(1400);
  const out = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const rows = (sel) => Array.prototype.filter.call(document.querySelectorAll(sel + ' li'), (li) => li.getClientRects().length > 0).length;
    const total = (sel) => document.querySelectorAll(sel + ' li').length;
    const said = () => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : ''; };
    /* Rule 39: a note lives about two seconds, so the answer is polled in 200 ms steps for three seconds and read from the
       app's own note element - and a note that is still the previous one does not count as this click's answer. */
    const click = async (id) => {
      const el = document.getElementById(id); if (!el) throw new Error('missing control ' + id);
      const before = said(); el.click();
      let seen = '';
      for (let i = 0; i < 15 && !seen; i++) { await wait(200); const t = said(); if (t && t !== before) seen = t; }
      return seen || said();
    };
    const clickOnly = async (id) => { const el = document.getElementById(id); if (!el) throw new Error('missing control ' + id); el.click(); await wait(700); };
    const res = {};
    res.laterTotal = total('#laterList');
    await clickOnly('laterRatedBtn333');
    await clickOnly('laterUnwBtn');
    res.laterSaid = await click('laterUnwBtn');
    res.laterRows = rows('#laterList');
    res.laterSaidOff = await click('laterRatedBtn333');
    res.laterRowsOff = rows('#laterList');
    res.histTotal = total('#histList');
    await clickOnly('histRatedBtn333');
    await clickOnly('histUnwBtn');
    res.histSaid = await click('histUnwBtn');
    res.histRows = rows('#histList');
    res.histSaidOff = await click('histRatedBtn333');
    res.histRowsOff = rows('#histList');
    return res;
  });
  const head = (t) => String(t || '').replace(/ - \d+ earlier update(s)? skipped$/, '').trim();
  assert.ok(out.laterRows < out.laterTotal, 'Watch later: with Only rated still on, turning Only unwatched off still hides rows (' + out.laterRows + ' of ' + out.laterTotal + ' showing)');
  assert.notEqual(head(out.laterSaid), 'Showing all saved videos.', 'Watch later: a chip that turns one filter off must not claim all saved videos are showing while another filter hides ' + (out.laterTotal - out.laterRows) + ' of ' + out.laterTotal + ' - it said "' + head(out.laterSaid) + '"');
  assert.equal(head(out.laterSaid), 'Showing only rated Watch later videos.', 'Watch later: the off message names the filter that still narrows the card (said "' + head(out.laterSaid) + '")');
  assert.equal(out.laterRowsOff, out.laterTotal, 'Watch later: with every filter off the whole list is back (' + out.laterRowsOff + ' of ' + out.laterTotal + ')');
  assert.equal(head(out.laterSaidOff), 'Showing all saved videos.', 'Watch later: and then the chip does say the whole list is showing (said "' + head(out.laterSaidOff) + '")');
  assert.ok(out.histRows < out.histTotal, 'Recently watched: with Only rated still on, turning Only unwatched off still hides rows (' + out.histRows + ' of ' + out.histTotal + ' showing)');
  assert.notEqual(head(out.histSaid), 'Showing all history.', 'Recently watched: a chip that turns one filter off must not claim all history is showing while another filter hides ' + (out.histTotal - out.histRows) + ' of ' + out.histTotal + ' - it said "' + head(out.histSaid) + '"');
  assert.equal(head(out.histSaid), 'Showing only rated Recently watched videos.', 'Recently watched: the off message names the filter that still narrows the card (said "' + head(out.histSaid) + '")');
  assert.equal(out.histRowsOff, out.histTotal, 'Recently watched: with every filter off the whole list is back (' + out.histRowsOff + ' of ' + out.histTotal + ')');
  assert.equal(head(out.histSaidOff), 'Showing all saved videos.', 'Recently watched: and then the chip falls back to its own all-line, the one it already carried (said "' + head(out.histSaidOff) + '")');
  console.log('PASS both cards name the filter that still hides rows (Watch later ' + out.laterRows + ' of ' + out.laterTotal + ', said "' + head(out.laterSaid) + '"; history ' + out.histRows + ' of ' + out.histTotal + ', said "' + head(out.histSaid) + '")');
});
