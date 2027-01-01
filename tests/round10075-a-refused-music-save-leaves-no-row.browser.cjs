// Run: node tests/round10075-a-refused-music-save-leaves-no-row.browser.cjs
// Round 10075: the queue card's Save queue as Music read savePlaylists()'s verdict before announcing the save, but it
// never took the row back out. With the device store full the card showed a Music playlist the store did not hold, said
// nothing, and a reload lost it. The sentence was already true; the row was the lie. This proves the card after the
// refusal matches what a reload shows, which is the only control that matters for a rolled-back write.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'One' }], favs: [], later: [], hist: [] }));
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
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const onCard = () => p.evaluate(() => {
    const box = document.getElementById('plList'); if (!box) return [];
    return Array.prototype.slice.call(box.querySelectorAll('*')).filter(e => e.children.length === 0 && /Music/.test(e.textContent || '')).map(e => (e.textContent || '').trim());
  });

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  await p.click('#saveMusicBtn');
  await p.waitForTimeout(800);
  const refused = await msg();
  assert.match(refused, /Could not save/, 'a refused write is named: ' + JSON.stringify(refused));
  assert.doesNotMatch(refused, /Music saved/, 'and the save is not announced: ' + JSON.stringify(refused));
  const afterRefusal = await onCard();
  assert.equal(afterRefusal.length, 0, 'and the card shows no Music playlist: ' + JSON.stringify(afterRefusal));
  assert.deepEqual(await stored(), [], 'the store holds none');

  // the control: a reload shows exactly what the card showed after the refusal
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  const afterReload = await onCard();
  assert.deepEqual(afterReload, afterRefusal, 'the card after the refusal matches what a reload shows');

  await unfill();
  await p.click('#saveMusicBtn');
  await p.waitForTimeout(800);
  assert.match(await msg(), /Music saved\. Tap Play Music any time\./, 'a save that lands is still announced: ' + JSON.stringify(await msg()));
  assert.deepEqual(await stored(), ['Music'], 'and Music is in the device store');
  assert.ok((await onCard()).length > 0, 'and the card shows it');

  assert.deepEqual(errors, []);
  console.log('PASS a refused Music save leaves no row, and the card matches a reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
