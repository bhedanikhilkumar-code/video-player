// Round 13865 (playlists lane, UI): the playlist card's "Queue playlist" chips answer a full queue with one sentence that
// offers two possible causes - "already before or at the current video, or queue full" - and a bare number. A person whose
// queue is full cannot tell which happened, and the number does not say what it counts.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 1; i <= 50; i++) queue.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Q' + i, ts: Date.now(), t: 0, dur: 60 });
    const items = [];
    for (let i = 1; i <= 6; i++) items.push({ id: 'p' + String(i).padStart(10, '0'), title: 'P' + i, t: 0, dur: 60 });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mine', items: items }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const clicked = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#plList button, .pl-card button')).filter(function (x) { return /Queue playlist next/i.test(x.textContent || ''); })[0];
    if (!b) return 'no chip';
    b.click();
    return (b.textContent || '').trim().slice(0, 40);
  });
  assert.notEqual(clicked, 'no chip', 'the card offers a queue chip: ' + clicked);
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const plMsg = document.getElementById('plMsg');
    const toast = document.getElementById('vpToast');
    return {
      line: plMsg ? (plMsg.textContent || '').trim() : '',
      toast: toast ? (toast.textContent || '').trim() : '',
      queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length
    };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.equal(after.queue, 50, 'a full queue stays full: ' + JSON.stringify(after));
  const said = after.line + ' ' + after.toast;
  assert.match(said, /full/i, 'the answer says the queue is full: ' + JSON.stringify(said));
  assert.doesNotMatch(said, /or queue full/i, 'and it does not offer two causes at once: ' + JSON.stringify(said));
  assert.match(said, /6 left out - the queue holds 50 videos\./, 'and it names what the cap kept out, in the queue own words: ' + JSON.stringify(said));
});
