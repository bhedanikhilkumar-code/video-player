// Run: node tests/round10072-the-playlist-import-reads-its-write.browser.cjs
// Round 10072: Import playlist pushed the list and called savePlaylists(), then said "Imported playlist ... with N
// videos." only when the write landed - and said nothing at all when it did not. With the device store full the
// playlist sat on the card until the next reload and then was gone, with no word either way. The same chip's other
// halves and the backup import already name a refused write (round 9994, 10008); this one was silent.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const file = '/tmp/round10072-playlist.json';
  fs.writeFileSync(file, JSON.stringify({ name: 'From a file', items: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }] }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
    let n = 0, full = false;
    for (const sz of sizes) {
      for (let i = 0; i < 400; i++) { try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { full = sz <= 1; break; } }
    }
    try { localStorage.setItem('filler-last', 'x'); localStorage.removeItem('filler-last'); full = false; } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler')).forEach(k => localStorage.removeItem(k)); });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const cards = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item, #plList > *')).map(e => (e.textContent || '').trim().slice(0, 40)));

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  await p.setInputFiles('#plImportFile', file);
  await p.waitForTimeout(1200);
  const refused = await msg();
  assert.match(refused, /Could not save/, 'a refused write is named, not left silent: ' + JSON.stringify(refused));
  assert.doesNotMatch(refused, /Imported playlist/, 'and is not claimed as an import: ' + JSON.stringify(refused));
  assert.deepEqual(await stored(), [], 'the device store holds no playlist it did not keep');
  assert.equal((await cards()).filter(t => /From a file/.test(t)).length, 0, 'and the card does not show one: ' + JSON.stringify(await cards()));

  await unfill();
  await p.setInputFiles('#plImportFile', file);
  await p.waitForTimeout(1200);
  const done = await msg();
  assert.match(done, /Imported playlist "From a file" with 2 videos\./, 'a write that lands is still announced: ' + JSON.stringify(done));
  assert.deepEqual(await stored(), ['From a file'], 'and the playlist is in the device store');

  assert.deepEqual(errors, []);
  console.log('PASS the playlist import names a refused write and keeps the playlists the device really has');
}).catch(e => { console.error(e); process.exitCode = 1; });
