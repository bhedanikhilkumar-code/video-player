// A voice search (round 487) filled the box and filtered the lists, then wrote its "Heard:
// ..." note into the same line the search summary uses - so the count disappeared, and a
// voice search that found nothing lost its "Nothing matches. Try another word." sentence
// while the "Search all lists" chip (round 5551) still appeared under it. The heard note now
// goes to the toast, and the summary stays on screen. Round 5554.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors, boot }) => {
  await c.addInitScript(() => {
    window.__srNext5554 = 'zebra';
    window.SpeechRecognition = class {
      constructor() { window.__sr5554 = this; }
      start() {
        const text = window.__srNext5554;
        setTimeout(() => {
          if (this.onresult) this.onresult({ results: [[{ transcript: text }]] });
          if (this.onend) this.onend();
        }, 20);
      }
      stop() { if (this.onend) this.onend(); }
    };
  });
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('aaaaaaaaaa1', 'Zebra one', 10)], favs: [mk('bbbbbbbbb01', 'Alpha fav', 30)], later: [], hist: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('ffffffffff1', 'Zebra parked', 40)]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => {
    const toastEl = document.getElementById('vpToast');
    const chip = document.getElementById('libSearchAllBtn5551');
    return {
      value: document.getElementById('libSearch').value,
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      toast: toastEl ? toastEl.textContent.trim() : '',
      chip: chip ? (!chip.hidden && getComputedStyle(chip).display !== 'none') : false
    };
  });
  const voice = async (text) => {
    await p.evaluate((t) => { window.__srNext5554 = t; }, text);
    await p.click('#vsMic');
    await p.waitForTimeout(600);
    return state();
  };

  // a voice search that finds something keeps its summary
  let s = await voice('zebra');
  assert.equal(s.value, 'zebra', 'the heard words fill the search box');
  assert.match(s.msg, /^Showing \d+ of \d+ matching rows/, 'the summary line survives the voice search (' + s.msg + ')');
  assert.ok(!/^Heard:/.test(s.msg), 'the heard note is not written over the summary');
  assert.match(s.toast, /zebra/, 'the heard note is shown as a toast instead (' + s.toast + ')');

  // a voice search that finds nothing still explains itself
  await p.evaluate(() => document.querySelector('#libScope button[data-scope="queue"]').click());
  await p.waitForTimeout(300);
  s = await voice('zzzqqq');
  assert.equal(s.msg, 'Nothing matches. Try another word.', 'the no-results sentence survives (' + s.msg + ')');
  assert.match(s.toast, /zzzqqq/, 'and the heard words are still reported (' + s.toast + ')');

  // the way-out chip still has its sentence beside it
  s = await voice('parked');
  // Round 8954: rounds 8431 and 8432 replaced this sentence with one that names the scope, which is
  // the same dead end this chip is for - the word matches, the queue scope hides it. The pin follows
  // the line; the chip assertion under it is unchanged.
  assert.equal(s.msg, 'Nothing in this list. Use Search all lists to find the matches.', 'a queue-scope voice search with only an archived match explains itself (' + s.msg + ')');
  assert.ok(s.chip, 'and the "Search all lists" chip is there to tap');

  assert.deepEqual(errors, []);
  console.log('PASS a voice search keeps the search summary instead of writing over it');
});
