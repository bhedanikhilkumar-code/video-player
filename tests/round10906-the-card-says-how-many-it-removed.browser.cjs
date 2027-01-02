// Round 10906 (w15): the card says how many it removed.
//
// The removal repaints the card, and the repaint clears the message line. The count was written before that repaint, so
// "Favourites removed: n" was wiped every time and never appeared - at any size of library, not only a big one.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: [], favs: mkRows(300, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const r = await p.evaluate(async () => {
    const card = document.getElementById('favLetGoCard');
    card.querySelector('summary').click();
    const started = Date.now();
    while (card.querySelectorAll('.lg-r').length < 300 && Date.now() - started < 15000) await new Promise((res) => setTimeout(res, 50));
    const chip = [...document.querySelectorAll('#lgTools .chip')].find((c) => /Remove selected/.test(c.textContent));
    chip.click();
    await new Promise((res) => setTimeout(res, 1200));
    return { msg: (document.getElementById('lgMsg') || {}).textContent, favs: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length };
  });

  assert.strictEqual(r.favs, 0, 'the removal left ' + r.favs + ' favourites');
  assert.ok(/300/.test(r.msg || ''), 'the card did not say how many it removed: ' + JSON.stringify(r.msg));

  console.log('PASS round10906-msg: removal said "' + r.msg + '" and left ' + r.favs + ' favourites');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
