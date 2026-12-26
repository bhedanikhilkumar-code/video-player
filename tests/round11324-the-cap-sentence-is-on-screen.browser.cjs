// Round 11324 (w15): the search's "showing the first N of M matches" line is on screen, and it counts what is on screen.
//
// Round 10910 capped a search at 150 drawn rows and put the sentence that says so inside the favourites list, because a
// silent truncation would have been the wrong answer. Two things were wrong with it. The pass that follows the painter
// hides every child of that list with no video behind it (round 10278), and the sentence is such a child - so it carried
// display:none at every query. And the painter only runs when the fold flips, so after the second keystroke the sentence
// still named the first query's count. Measured on the bundle before this round: "V" drew 150 rows and said "of 10000",
// then "Video 1" narrowed the list to 102 rows while the sentence still said "of 10000" (the true count was 4168).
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
    const settle = async () => { await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); await new Promise((res) => setTimeout(res, 350)); };
    const type = async (q) => { s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); await settle(); };
    const read = () => {
      const note = document.querySelector('#favList .fav-cap-10014');
      const rows = [...document.querySelectorAll('#favList .lib-item')];
      const m = note ? /first (\d+) of (\d+) matches/.exec(note.textContent) : null;
      return {
        visible: rows.filter((x) => x.offsetHeight > 0).length,
        present: !!note,
        text: note ? note.textContent : '',
        display: note ? getComputedStyle(note).display : null,
        height: note ? Math.round(note.getBoundingClientRect().height) : 0,
        last: note ? document.getElementById('favList').lastElementChild === note : false,
        said: m ? [Number(m[1]), Number(m[2])] : null
      };
    };
    const out = {};
    await type('V'); out.V = read();
    await type('Video 1'); out.narrowed = read();
    await type(''); out.cleared = read();
    return out;
  });

  assert.ok(r.V.present, 'typing "V" drew 150 of 10,000 matches and the list says nothing about the ones it left out');
  assert.ok(/first 150 of 10000 matches/.test(r.V.text), 'the sentence under the rows is wrong: ' + JSON.stringify(r.V.text));
  assert.notStrictEqual(r.V.display, 'none', 'the sentence "' + r.V.text + '" is in the page but hidden (display ' + r.V.display + ')');
  assert.ok(r.V.height > 0, 'the sentence "' + r.V.text + '" has no height (' + r.V.height + ')');
  assert.ok(r.V.last, 'the sentence is not the last row of the list');

  assert.ok(r.narrowed.present, 'after "Video 1" the list drew fewer rows than it has matches and says nothing about it');
  assert.ok(r.narrowed.height > 0 && r.narrowed.display !== 'none', 'the sentence is hidden after "Video 1"');
  assert.deepStrictEqual(r.narrowed.said && r.narrowed.said[0], r.narrowed.visible,
    'the sentence says it is showing ' + JSON.stringify(r.narrowed.said) + ' but the list shows ' + r.narrowed.visible + ' rows');
  assert.ok(r.narrowed.said && r.narrowed.said[1] > r.narrowed.said[0] && r.narrowed.said[1] < 10000,
    'the sentence still counts the first query\'s matches: ' + JSON.stringify(r.narrowed.said));

  assert.strictEqual(r.cleared.present, false, 'the list still says it is showing part of the matches with an empty box');

  console.log('PASS round11324: "V" says "' + r.V.text + '" (' + r.V.height + 'px tall, last row), then "Video 1" says "' + r.narrowed.text + '" over ' + r.narrowed.visible + ' rows, and clearing the box drops it');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
