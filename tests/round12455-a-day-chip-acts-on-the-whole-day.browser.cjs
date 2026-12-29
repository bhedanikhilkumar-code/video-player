// Round 12455: the day chips on a history day heading - Queue this day, Clear this day, Copy this day, Save day as
// playlist - were built from the rows the list was showing, so with a filter on they acted on part of the day while
// saying the whole day. Measured with Only unwatched on: two rows in Today, one of them watched, and "Clear this day"
// took the one row it could see and said "Day removed from history." while the other row of that day stayed. Observable:
// the chips act on the day they name, and the days above and below are untouched.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [
      { id: 'aaaaaaaaaa1', title: 'Watched today', ts: now - 60000, t: 0, dur: 600, done: true },
      { id: 'bbbbbbbbbb2', title: 'Unwatched today', ts: now - 120000, t: 90, dur: 600 },
      { id: 'cccccccccc3', title: 'Yesterday row', ts: now - 30 * 3600000, t: 45, dur: 600 }
    ], later: [] }));
  });
  await boot();
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const b = document.getElementById('histUnwBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const shown = await p.evaluate(() => Array.from(document.querySelectorAll('#histList li')).map(function (li) { return (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30); }).filter(Boolean));
  assert.ok(shown.some(function (t) { return /Unwatched today/.test(t); }), 'the filter is on and showing the unwatched row: ' + JSON.stringify(shown).slice(0, 200));
  assert.ok(!shown.some(function (t) { return /Watched today/.test(t); }), 'and hiding the watched one: ' + JSON.stringify(shown).slice(0, 200));

  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#histList button')).filter(function (x) { return /Clear this day/.test(x.textContent || ''); })[0]; if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({
    hist: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist.map(function (h) { return h.id; }),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));
  assert.match(after.toast, /Day removed from history/i, 'the note still says the day went: ' + after.toast.slice(0, 120));
  assert.deepEqual(after.hist, ['cccccccccc3'], 'and the whole day really went, not just the rows the filter was showing - yesterday stays: ' + JSON.stringify(after.hist));

  assert.deepEqual(errors, []);
  console.log('PASS a day chip acts on the whole day it names, even with a filter hiding half of it');
}).catch(error => { console.error(error); process.exitCode = 1; });
