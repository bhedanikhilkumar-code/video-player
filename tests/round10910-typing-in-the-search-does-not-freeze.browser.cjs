// Round 10910 (w15): typing in the library search at a big store does not freeze the page.
//
// At 10,000 favourites one keystroke drew every matching row: "V" took 20,093 ms, "Video 1" 3,365 ms, about 3 ms a row.
// The count in the summary still tells the truth about how many match; the list now draws the first 150 and says so.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(10000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const r = await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    const type = async (q) => {
      const t0 = performance.now();
      s.value = q; s.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      return Math.round(performance.now() - t0);
    };
    const first = await type('V');
    // Round 11360 (w15): the note under the rows names the word in the box now, not the first word that was typed
    // (round 11324), so it is read here, while "V" is still the word, instead of at the end after the box has narrowed.
    const noteFirst = (document.querySelector('#favList .fav-cap-10014') || {}).textContent || '';
    await new Promise((res) => setTimeout(res, 200));
    const rest = [];
    for (const q of ['Vi', 'Vid', 'Vide', 'Video 1']) { rest.push([q, await type(q)]); await new Promise((res) => setTimeout(res, 150)); }
    const rows = document.querySelectorAll('#favList .lib-item').length;
    const note = document.querySelector('#favList .fav-cap-10014');
    return { first, rest, rows, note: note ? note.textContent : '', noteFirst };
  });

  assert.ok(r.first < 2000, 'the first keystroke took ' + r.first + ' ms - opening the search at 10,000 favourites');
  r.rest.forEach(([q, ms]) => assert.ok(ms < 1000, 'typing "' + q + '" took ' + ms + ' ms'));
  assert.ok(r.rows <= 151, 'the search drew ' + r.rows + ' rows');
  assert.ok(/first 150 of 10000 matches/.test(r.noteFirst), 'the list does not say it is showing part of the matches: ' + JSON.stringify(r.noteFirst));
  // Round 11360 (w15): and the count under the rows is the word that is in the box, so after narrowing it is no longer
  // the first word's 10,000 - it is the rows this word has, and it still says how many of them are on screen.
  const said = /first (\d+) of (\d+) matches/.exec(r.note);
  assert.ok(said && Number(said[1]) === r.rows && Number(said[2]) > Number(said[1]), 'the note after narrowing does not count the rows on screen: ' + JSON.stringify(r.note) + ' over ' + r.rows + ' rows');

  console.log('PASS round10910: first keystroke ' + r.first + ' ms, then ' + JSON.stringify(r.rest) + ', ' + r.rows + ' rows, note "' + r.noteFirst + '" then "' + r.note + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
