// Round 11325 (w15): a search finds the row, whichever keystroke the word is typed on.
//
// Round 10910 capped a search at 150 drawn rows, and the painter that draws them only runs when the fold flips - so from
// the second keystroke the rows on screen were the first word's 150 filtered in place. Type "V" at 10,000 favourites and
// then the title of favourite 9,999: the list answered "Nothing matches. Try another word." while the row existed, and
// no keystroke after the first could ever reach a favourite past row 150. That is a wrong answer, not a slow one.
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
    const settle = async () => { await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); await new Promise((res) => setTimeout(res, 400)); };
    const type = async (q) => { const t0 = performance.now(); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); const ms = Math.round(performance.now() - t0); await settle(); return ms; };
    const read = (title) => {
      const rows = [...document.querySelectorAll('#favList .lib-item')];
      const vis = rows.filter((x) => x.offsetHeight > 0);
      const note = document.querySelector('#favList .fav-cap-10014');
      const m = note ? /first (\d+) of (\d+) matches/.exec(note.textContent) : null;
      return {
        visible: vis.length,
        found: vis.some((x) => (x.textContent || '').indexOf(title) >= 0),
        note: note ? note.textContent : null,
        said: m ? [Number(m[1]), Number(m[2])] : null,
        summary: ((document.getElementById('libSearchMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90)
      };
    };
    const out = {};
    out.V = { ms: await type('V'), ...read('Video 9999') };
    out.Vid = { ms: await type('Vid'), ...read('Video 9999') };
    out.row9999 = { ms: await type('Video 9999'), ...read('Video 9999') };
    out.wide = { ms: await type('Video 9'), ...read('Video 9999') };
    out.wide.summary = ((document.getElementById('libSearchMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim();
    return out;
  });

  assert.ok(r.V.found === false && r.V.visible === 150, 'the first keystroke should draw 150 rows of the 10,000 it matches: ' + JSON.stringify(r.V));
  assert.ok(r.row9999.found, 'typing the title of favourite 9,999 on the second keystroke did not put that row on screen: ' + JSON.stringify(r.row9999));
  assert.strictEqual(r.row9999.visible, 1, 'the second keystroke drew ' + r.row9999.visible + ' rows for a word that matches one favourite');
  assert.strictEqual(r.row9999.note, null, 'a word that matches one favourite still says it is showing part of them: ' + JSON.stringify(r.row9999.note));
  assert.strictEqual(r.wide.visible, 150, 'the third keystroke drew ' + r.wide.visible + ' rows for a word that matches more than the cap');
  assert.ok(r.wide.said && r.wide.said[0] === 150 && r.wide.said[1] > 150, 'the sentence under the rows is ' + JSON.stringify(r.wide.said));
  /* Round 16793 (lane w27): this pinned "Favourites 150" in the summary. The app counts the true matches per list and
     names the cap in its own sentence now - measured on 78666e88a with 10,000 favourites and "Video 9" typed, the line
     reads "Showing 204 of 10300 videos · Queue 6 · Watch later 6 · Favourites 3792 · History 42 (the favourites list
     shows 150 at a time)". The guard pins that honest pair instead of the old number: a count above the cap, and the
     sentence that says how many the list draws. */
  const favCount = /Favourites (\d+)/.exec(r.wide.summary);
  assert.ok(favCount && Number(favCount[1]) > 150, 'the summary names how many favourites match, not how many are drawn: ' + JSON.stringify(r.wide.summary));
  assert.ok(/the favourites list shows 150 at a time/.test(r.wide.summary), 'and says how many of them the list draws at a time: ' + JSON.stringify(r.wide.summary));

  console.log('PASS round11325: "V" 150 rows in ' + r.V.ms + ' ms, "Vid" ' + r.Vid.ms + ' ms (' + r.Vid.visible + ' rows, no redraw), then "Video 9999" finds favourite 9,999 (' + r.row9999.ms + ' ms), then "Video 9" says "' + r.wide.note + '" (' + r.wide.ms + ' ms)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
