// Run: node tests/round9825-a-refused-save-is-not-announced-by-a-chip.browser.cjs
// Round 9825 (playlists lane): five chips in the playlist card saved a change and then said it had happened without
// reading the save - Note, Add queue, By length, Duplicate and Rename. Four of them stayed quiet only because
// savePlaylists leaves a one-shot flag that swallows the next plSay; the fifth, By length, put an Undo toast on screen
// for a sort the device had refused to write. Measured with the device refusing every playlist write: no chip may claim
// anything, the card must say the store refused, and the same chip must still speak once the store works again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'Long one' },
      { id: 'bbbbbbbbb01', title: 'Short one' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'ddddddddd04', title: 'Queued one' }], favs: [], later: [],
      hist: [{ id: 'aaaaaaaaaa1', dur: 900 }, { id: 'bbbbbbbbb01', dur: 120 }]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // every toast from here on, in the order the app put them up
  await p.evaluate(() => {
    window.__t9825 = [];
    window.__r9825 = setInterval(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (t && window.__t9825[window.__t9825.length - 1] !== t) window.__t9825.push(t);
    }, 80);
  });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  const toasts = () => p.evaluate(() => (window.__t9825 || []).join(' | '));
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'));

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
  const answer = (text) => p.evaluate((v) => { window.vpAsk = async () => v; }, text);

  assert.deepEqual((await store())[0].items.map((x) => x.title), ['Long one', 'Short one'], 'the playlist starts as it was saved');

  // the device refuses every playlist write from here on
  await p.evaluate(() => {
    window.__realSet9825 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError');
      return window.__realSet9825.call(this, k, v);
    };
  });

  // 1. By length: the sentence and the Undo both claimed a sort the store never took
  const sorted = await press('By length');
  assert.equal(sorted.found, true, 'the By length chip is on the card: ' + JSON.stringify(sorted.chips));
  assert.ok(/Could not save/.test(await msg()), 'the card says the device refused the write: ' + JSON.stringify(await msg()));
  assert.ok(!/sorted/i.test(await msg()), 'and no sort is claimed on the card: ' + JSON.stringify(await msg()));
  assert.ok(!/sorted/i.test(await toasts()), 'no toast offers Undo for a sort that was never written: ' + JSON.stringify(await toasts()));
  assert.deepEqual((await store())[0].items.map((x) => x.title), ['Long one', 'Short one'], 'the store keeps the old order');

  // 2. Add queue
  const added = await press('Add queue');
  assert.equal(added.found, true, 'the Add queue chip is on the card: ' + JSON.stringify(added.chips));
  assert.ok(!/Added from the queue/.test(await msg()), 'a refused add is not announced: ' + JSON.stringify(await msg()));

  // 3. Note
  await answer('for exam revision');
  const noted = await press('📝 Note');
  assert.equal(noted.found, true, 'the Note chip is on the card: ' + JSON.stringify(noted.chips));
  assert.ok(!/Note saved/.test(await msg()), 'a refused note is not announced: ' + JSON.stringify(await msg()));

  // 4. Rename
  await answer('Study 2');
  const renamed = await press('Rename');
  assert.equal(renamed.found, true, 'the Rename chip is on the card: ' + JSON.stringify(renamed.chips));
  assert.ok(!/Renamed/.test(await msg()), 'a refused rename is not announced: ' + JSON.stringify(await msg()));

  // 5. Duplicate
  const dup = await press('Duplicate');
  assert.equal(dup.found, true, 'the Duplicate chip is on the card: ' + JSON.stringify(dup.chips));
  assert.ok(!/Duplicated as/.test(await msg()), 'a refused duplicate is not announced: ' + JSON.stringify(await msg()));
  assert.equal((await store()).length, 1, 'and the store still holds the one playlist');

  // the guards refuse the refusal, not the chip: with the store working, the same chips speak
  await p.evaluate(() => { Storage.prototype.setItem = window.__realSet9825; });
  await press('By length');
  assert.ok(/sorted/i.test(await msg()), 'with the store working again the same chip says what it did: ' + JSON.stringify(await msg()));
  // The two videos the playlist holds sort shortest first. This line used to expect a third row - the queue's video,
  // which a refused Add queue left in memory when this guard was written. Round 10092 made a refused add take its row
  // back, so the playlist still holds two videos here and the allowed save writes two. The app is right; the old
  // expectation described the lie that round removed.
  assert.deepEqual((await store())[0].items.map((x) => x.title), ['Short one', 'Long one'],
    'and the order really is written: ' + JSON.stringify((await store())[0].items.map((x) => x.title)));
  console.log('PASS a refused save is not announced by a chip');
}).catch((e) => { console.error(e); process.exitCode = 1; });
