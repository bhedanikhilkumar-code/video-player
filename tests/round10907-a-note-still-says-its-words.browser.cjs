// Round 10907 (w15): a note still says its words, and leaves nothing behind in the window.
//
// Removing the trace must not touch what a person sees: the queue's Lock chip still raises a note with its own words,
// and after it there is no __p9385 array growing in the page.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(2000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const r = await p.evaluate(async () => {
    const row = document.querySelector('#queueList .lib-item');
    const btn = [...row.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '').indexOf('Lock') >= 0);
    const label = btn.getAttribute('aria-label') || '';
    const title = label.indexOf(':') >= 0 ? label.slice(label.indexOf(':') + 1).trim() : '';
    const t0 = performance.now();
    btn.click();
    // Wait for the note instead of sleeping 500 ms (the app raised it 318 ms after the press here, so a
    // loaded box can outrun the sleep), and pin the sentence: this guard used to accept any non-empty
    // note, so a wrong sentence passed it.
    let text = '';
    while (performance.now() - t0 < 20000) {
      const t = document.getElementById('vpToast');
      if (t && t.classList.contains('show') && (t.textContent || '').trim()) { text = (t.textContent || '').trim(); break; }
      await new Promise((res) => setTimeout(res, 50));
    }
    const toast = document.getElementById('vpToast');
    return { shown: !!(toast && toast.classList.contains('show')), text, title, trace: typeof window.__p9385 };
  });

  assert.strictEqual(r.shown, true, 'the note did not show at all after the Lock chip');
  assert.ok(r.text.length > 0, 'the note showed with no words in it');
  assert.match(r.text, /Locked in the queue - clean-up chips keep it\.$/, 'the note says the Lock chip\'s own sentence (' + JSON.stringify(r.text) + ')');
  if (r.title) assert.ok(r.text.indexOf(r.title + ':') === 0, 'the note names the row it locked - ' + JSON.stringify(r.title) + ' (' + JSON.stringify(r.text) + ')');
  assert.strictEqual(r.trace, 'undefined', 'the page still keeps the __p9385 trace array after a note');

  console.log('PASS round10907: note said "' + r.text + '" and left window.__p9385 ' + r.trace);
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
