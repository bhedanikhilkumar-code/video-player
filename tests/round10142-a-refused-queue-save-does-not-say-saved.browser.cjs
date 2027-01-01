// Run: node tests/round10142-a-refused-queue-save-does-not-say-saved.browser.cjs
// Round 10142: "Save queue as playlist" gated its toast on the save but wrote its own line under the form either way, so a device
// that refused the write was told "Saved "Q" with 1 video." over a store that held nothing - and a new playlist stayed on the card.
// Its neighbour, the add-to-playlist popover's create, already took the row back and named the refusal; this path did neither.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'One' }], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const names = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const cardNames = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList button'))
    .map(b => (b.getAttribute('aria-label') || '').trim()).filter(l => /^Delete: /.test(l)).map(l => l.replace(/^Delete: /, '')));
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const save = async (name) => {
    await p.evaluate((n) => { const inp = document.getElementById('plName'); if (inp) inp.value = n; }, name);
    const was = await p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
    await p.click('#plSaveBtn');
    /* Round 17455 (lane w27): this waited a flat 700 ms and then read the line, so a box that took longer called a
       healthy app broken. The line the assertions below read is waited for - a refused save and a save that lands both
       write it. */
    await p.waitForFunction((prev) => { const m = document.getElementById('plMsg'); return !!m && (m.textContent || '').trim() !== prev; }, was, { timeout: 15000 });
  };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10142) window.__setItem10142 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10142.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10142) Storage.prototype.setItem = window.__setItem10142; });

  await refuseWrites();
  await save('Q');
  assert.deepEqual(await names(), [], 'a refused save leaves the store empty: ' + JSON.stringify(await names()));
  assert.deepEqual(await cardNames(), [], 'and no playlist row is left on the card: ' + JSON.stringify(await cardNames()));
  assert.doesNotMatch(await msg(), /^Saved/, 'and the form does not claim the save: ' + JSON.stringify(await msg()));
  assert.match(await msg(), /Could not save/, 'and it names the refusal instead: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await cardNames(), [], 'the card after the refusal matches what a reload shows');

  await allowWrites();
  await save('Q');
  assert.deepEqual(await names(), ['Q'], 'with room the save lands: ' + JSON.stringify(await names()));
  assert.match(await msg(), /^Saved "Q" with 1 video\.$/, 'and the form says what it did: ' + JSON.stringify(await msg()));
  const made = await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return a[0] ? a[0].items.map(x => x.id) : []; });
  assert.deepEqual(made, ['aaaaaaaaaaa'], 'and the playlist holds the queue: ' + JSON.stringify(made));

  assert.deepEqual(errors, []);
  console.log('PASS a refused queue save says nothing it did not do, and a save that lands still saves');
}).catch(e => { console.error(e); process.exitCode = 1; });
