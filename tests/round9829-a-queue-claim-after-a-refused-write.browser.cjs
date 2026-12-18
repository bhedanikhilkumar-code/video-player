// Run: node tests/round9829-a-queue-claim-after-a-refused-write.browser.cjs
// Round 9829 (playlists lane): two chips on the playlist card write the library - Add to queue and To Watch later - and
// both say what they did without reading the save. saveLib() rolls every list back to what the store holds when the
// write is refused (round 8773) and says one sentence for it, so the card was claiming "Added 2 videos to the queue."
// over a queue the device had refused and the app had already put back to empty. Measured with the device refusing
// every library write.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'Long one' },
      { id: 'bbbbbbbbb01', title: 'Short one' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  const lib = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}'));
  const press = (label) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    if (!chips.some((b) => (b.textContent || '').trim() === want)) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise((r) => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 500));
    return { found: true };
  }, label);

  // the device refuses every library write from here on
  await p.evaluate(() => {
    window.__realSet9829 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1') throw new Error('QuotaExceededError');
      return window.__realSet9829.call(this, k, v);
    };
  });

  const add = await press('Add to queue');
  assert.equal(add.found, true, 'the Add to queue chip is on the card: ' + JSON.stringify(add.chips));
  assert.ok(!/Added \d+ videos? to the queue/.test(await msg()),
    'a refused add is not announced: ' + JSON.stringify(await msg()));
  assert.deepEqual((await lib()).queue, [], 'and the store still holds an empty queue');

  const later = await press('To Watch later');
  assert.equal(later.found, true, 'the To Watch later chip is on the card: ' + JSON.stringify(later.chips));
  assert.ok(!/Parked in Watch later/.test(await msg()),
    'a refused park is not announced: ' + JSON.stringify(await msg()));
  assert.deepEqual((await lib()).later, [], 'and the store still holds an empty Watch later');

  // with the store working the same chips speak, and the rows really land
  await p.evaluate(() => { Storage.prototype.setItem = window.__realSet9829; });
  await press('Add to queue');
  assert.match(await msg(), /Added 2 videos to the queue\./, 'with the store working the add is announced: ' + JSON.stringify(await msg()));
  assert.equal((await lib()).queue.length, 2, 'and the queue really holds both videos');
  await press('To Watch later');
  assert.match(await msg(), /Parked in Watch later: 2/, 'and the park is announced: ' + JSON.stringify(await msg()));
  assert.equal((await lib()).later.length, 2, 'and Watch later really holds both videos');
  console.log('PASS a queue claim after a refused write');
}).catch((e) => { console.error(e); process.exitCode = 1; });
