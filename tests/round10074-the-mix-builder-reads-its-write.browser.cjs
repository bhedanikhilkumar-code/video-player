// Run: node tests/round10074-the-mix-builder-reads-its-write.browser.cjs
// Round 10074: the Mix builder's Save as playlist pushed the list, called savePlaylists() and never read the answer,
// then said "Mix saved as a playlist: <name>". With the device store full the write is refused, nothing is kept, and
// the person reads a save that did not happen. Every other playlist save path in the card reads the verdict (rounds
// 7430, 9825, 10072); this one was left claiming.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [{ id: 'aaaaaaaaaaa', title: 'One' }], later: [],
      hist: [{ id: 'aaaaaaaaaaa', title: 'One', dur: 600, done: false }]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
    let n = 0, full = false;
    for (const sz of sizes) { for (let i = 0; i < 400; i++) { try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { full = sz <= 1; break; } } }
    try { localStorage.setItem('filler-last', 'x'); localStorage.removeItem('filler-last'); full = false; } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler')).forEach(k => localStorage.removeItem(k)); });
  const msg = () => p.evaluate(() => (document.getElementById('mxMsg') || {}).textContent.trim());
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const save = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#mxAct button')).filter(x => /Save as playlist/.test(x.textContent))[0];
    if (!b) return 'NO BUTTON';
    b.click(); return 'clicked';
  });

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  assert.equal(await save(), 'clicked', 'the mix has one item to save');
  await p.waitForTimeout(600);
  const refused = await msg();
  assert.match(refused, /Could not save/, 'a refused write is named, not claimed as a save: ' + JSON.stringify(refused));
  assert.doesNotMatch(refused, /Mix saved as a playlist/, 'and the save is not announced: ' + JSON.stringify(refused));
  assert.deepEqual(await stored(), [], 'the device store holds no playlist it did not keep');

  await unfill();
  assert.equal(await save(), 'clicked', 'the same mix is saved again with room');
  await p.waitForTimeout(600);
  const done = await msg();
  assert.match(done, /Mix saved as a playlist: Mix builder/, 'a save that lands is still announced: ' + JSON.stringify(done));
  assert.equal((await stored()).length, 1, 'and the playlist is in the device store: ' + JSON.stringify(await stored()));

  assert.deepEqual(errors, []);
  console.log('PASS the mix builder names a refused save and keeps the playlists the device really has');
}).catch(e => { console.error(e); process.exitCode = 1; });
