// Run: node tests/round9827-a-refusal-after-a-failed-save-is-heard.browser.cjs
// Round 9827 (playlists lane): savePlaylists used to leave a one-shot flag that made plSay swallow the very next
// sentence. A chip that correctly refused to claim (Delete reads the save and returns) left that flag standing, so the
// NEXT sentence on the card was eaten - here, the refusal a different playlist gives when you ask it to sort one video.
// The flag is gone; every chip that claims a save reads the save's verdict instead. Measured with the device refusing
// every playlist write.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Study', items: [{ id: 'aaaaaaaaaa1', title: 'Long one' }, { id: 'bbbbbbbbb01', title: 'Short one' }] },
      { name: 'Solo', items: [{ id: 'cccccccccc3', title: 'Only one' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: 'aaaaaaaaaa1', dur: 900 }, { id: 'bbbbbbbbb01', dur: 120 }]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  const names = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item'))
    .map((li) => (li.querySelector('.pl-name') || li).textContent.trim().split('\n')[0]));
  // press a chip on the card row whose name is given; opens More when the chip is behind it
  const press = (name, label) => p.evaluate(async (want) => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item'));
    const li = rows.filter((r) => ((r.querySelector('.pl-name') || r).textContent || '').indexOf(want[0]) >= 0)[0];
    if (!li) return { found: false, rows: rows.length };
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    if (!chips.some((b) => (b.textContent || '').trim() === want[1])) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise((r) => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter((b) => (b.textContent || '').trim() === want[1])[0];
    if (!hit) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 500));
    return { found: true };
  }, [name, label]);

  assert.deepEqual(await names(), ['Study', 'Solo'], 'the card shows both playlists: ' + JSON.stringify(await names()));
  // the device refuses every playlist write from here on
  await p.evaluate(() => {
    window.__realSet9827 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError');
      return window.__realSet9827.call(this, k, v);
    };
    window.vpConfirm = async () => true;
  });

  // Delete reads the save, sees the refusal, and says nothing - which is right, and leaves no flag behind any more
  const del = await press('Study', 'Delete');
  assert.equal(del.found, true, 'the Delete chip is on the card: ' + JSON.stringify(del));
  assert.ok(/Could not save/.test(await msg()), 'the card says the device refused the write: ' + JSON.stringify(await msg()));
  assert.ok(!/Deleted\./.test(await msg()), 'and the delete is not announced: ' + JSON.stringify(await msg()));

  // the very next sentence on the card must still be heard: one video has no order to sort
  const srt = await press('Solo', 'Sort A-Z');
  assert.equal(srt.found, true, 'the Sort A-Z chip is on the card: ' + JSON.stringify(srt.chips));
  assert.equal(await msg(), 'A playlist needs at least two videos to sort.',
    'the refusal after a failed save is heard: ' + JSON.stringify(await msg()));

  // and the chips that used to lean on the flag claim nothing now that it is gone
  const pin = await press('Solo', '📌 Pin');
  assert.equal(pin.found, true, 'the Pin chip is on the card: ' + JSON.stringify(pin.chips));
  assert.ok(!/Pinned on top/.test(await msg()), 'a refused pin is not announced: ' + JSON.stringify(await msg()));
  const lock = await press('Solo', '🔓 Lock');
  assert.equal(lock.found, true, 'the Lock chip is on the card: ' + JSON.stringify(lock.chips));
  assert.ok(!/^Locked:/.test(await msg()), 'a refused lock is not announced: ' + JSON.stringify(await msg()));

  // with the store working, the same chips speak again
  const probe = await p.evaluate(() => {
    Storage.prototype.setItem = window.__realSet9827;
    try { localStorage.setItem('vp-probe9827', 'x'); localStorage.removeItem('vp-probe9827'); return 'writable'; }
    catch (e) { return 'ERR ' + String(e.message); }
  });
  assert.equal(probe, 'writable', 'the store is writable again: ' + probe);
  // A refused pin now takes itself back (round 10085), so the chip still reads "📌 Pin" - this guard used to press
  // "📌 Pinned" here, on the premise that the refused pin had left the chip toggled in memory. That premise is the lie
  // 10085 removed. What the guard is asking - does the chip speak once the store works - is asked of the state the app
  // is actually in: press Pin again, and it pins.
  const pin2 = await press('Solo', '📌 Pin');
  assert.equal(pin2.found, true, 'the pin chip is still the one the card offers: ' + JSON.stringify(pin2.chips));
  assert.match(await msg(), /^Pinned/, 'with the store working the pin is announced: ' + JSON.stringify(await msg()));
  assert.equal((await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1'))
    .filter((x) => x.name === 'Solo')[0].pinned)), true, 'and the pin is really written');
  console.log('PASS a refusal after a failed save is heard');
}).catch((e) => { console.error(e); process.exitCode = 1; });
