// Run: node tests/round10003-shuffle-play-does-not-claim-a-queue-the-device-refused.browser.cjs
// Round 16870 (w29): the shuffle refusal note is awaited, not sampled - it lands about 970 ms after the tap.
// Round 10003 (playlists lane): Shuffle play replaces the queue, then says "Playing in shuffled order: <name> - N videos."
// without reading the save. saveLib() puts every list back to what the store holds when the write is refused (round
// 8773) and says one sentence for it, so on a refused write the card claimed to be playing a shuffled queue the device
// had refused and the app had already put back, and it started playing from that rolled-back queue.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'First' },
      { id: 'bbbbbbbbb01', title: 'Second' },
      { id: 'cccccccccc3', title: 'Third' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  const queue = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.title));
  const press = (label) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    if (!li) return { found: false };
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    if (!chips.some((b) => (b.textContent || '').trim() === want)) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise((r) => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 600));
    return { found: true };
  }, label);

  // the device refuses every library write from here on
  await p.evaluate(() => {
    window.__realSet10003 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1') throw new Error('QuotaExceededError');
      return window.__realSet10003.call(this, k, v);
    };
  });

  // the app answers a refused library write in a failing toast (round 9445: one sentence everywhere), so the tap is
  // answered there - the card's own line must simply not claim the shuffle
  await p.evaluate(() => {
    window.__t10003 = [];
    window.__r10003 = setInterval(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (t && window.__t10003[window.__t10003.length - 1] !== t) window.__t10003.push(t);
    }, 80);
  });
  const sh = await press('Shuffle play');
  assert.equal(sh.found, true, 'the Shuffle play chip is on the card: ' + JSON.stringify(sh.chips));
  // The refused save's note lands about 970 ms after the tap (measured), and press() only waits 600 ms, so wait for
  // the note instead of reading whatever happens to be there.
  await p.waitForFunction(() => (window.__t10003 || []).some((t) => /Could not save/.test(t)), null, { timeout: 6000 }).catch(() => {});
  const toasts = await p.evaluate(() => (window.__t10003 || []).join(' | '));
  assert.ok(/Could not save: browser storage is full or blocked/.test(toasts),
    'the app says the device refused the write: ' + JSON.stringify(toasts));
  assert.ok(!/Playing in shuffled order/.test(toasts),
    'a refused shuffle is not announced as playing: ' + JSON.stringify(toasts));
  assert.deepEqual(await queue(), [], 'and the store still holds an empty queue');

  // with the store working the same chip speaks and the queue really changes, so the guard refuses the refusal
  await p.evaluate(() => { Storage.prototype.setItem = window.__realSet10003; });
  const sh2 = await press('Shuffle play');
  assert.equal(sh2.found, true, 'the chip is still there');
  await p.waitForFunction(() => (window.__t10003 || []).some((t) => /Playing in shuffled order/.test(t)), null, { timeout: 6000 }).catch(() => {});
  // Round 13490 (w9): the sentence lives in the toast now - the shuffle calls toastUndo with it - so that is where it is read.
  // The card's own line is not part of this promise any more, and asserting it there is what kept this guard red.
  const said = await p.evaluate(() => (window.__t10003 || []).join(' | '));
  assert.match(said, /Playing in shuffled order: "Study" - 3 videos\./, 'with the store working the shuffle speaks in the toast: ' + JSON.stringify(said));
  assert.deepEqual((await queue()).sort(), ['First', 'Second', 'Third'], 'and the queue really holds all three: ' + JSON.stringify(await queue()));
  console.log('PASS shuffle play does not claim a queue the device refused');
}).catch((e) => { console.error(e); process.exitCode = 1; });
