// Run: node tests/round10085-a-refused-pin-leaves-the-row-as-it-was.browser.cjs
// Round 10085: the Pin and Lock chips flip the playlist's own flag, call savePlaylists() and only speak when the write
// lands. On a refusal the flag stayed flipped in memory, so the card showed "📌 Pinned" for a playlist the store had not
// pinned, and a reload put it back. The restore here is exact because the flag is one value: put the old one back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] }]));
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
  const pinned = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return a[0] && a[0].pinned === true; } catch (e) { return 'unreadable'; } });
  const chip = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /📌/.test(x.getAttribute('aria-label') || ''))[0];
    return b ? { aria: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed') } : 'no chip';
  });
  const clickPin = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /📌/.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  assert.equal(await clickPin(), 'clicked', 'the pin chip is there');
  await p.waitForTimeout(400);
  const afterRefusal = await chip();
  assert.equal(afterRefusal.pressed, 'false', 'the chip does not claim a pin the store refused: ' + JSON.stringify(afterRefusal));
  assert.doesNotMatch(afterRefusal.aria, /Pinned/, 'and its name is the unpinned one: ' + JSON.stringify(afterRefusal));
  assert.equal(await pinned(), false, 'the store holds no pin');

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await chip(), afterRefusal, 'the card after the refusal matches what a reload shows');

  // the happy path: a pin that lands still pins, and the store holds it
  await unfill();
  assert.equal(await clickPin(), 'clicked', 'the same chip with room');
  await p.waitForTimeout(400);
  assert.equal((await chip()).pressed, 'true', 'the chip shows the pin: ' + JSON.stringify(await chip()));
  assert.equal(await pinned(), true, 'and the store holds it');

  // the lock chip is the same shape and gets its own assertion, so a fix that covers one and not the other fails here
  const lockChip = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /\uD83D\uDD12|\uD83D\uDD13/.test(x.getAttribute('aria-label') || ''))[0];
    return b ? { aria: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed') } : 'no chip';
  });
  const clickLock = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /\uD83D\uDD12|\uD83D\uDD13/.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });
  const locked = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return a[0] && a[0].lock === true; } catch (e) { return 'unreadable'; } });
  const filled2 = await fill();
  assert.equal(filled2.full, true, 'the device store is full again: ' + JSON.stringify(filled2));
  assert.equal(await clickLock(), 'clicked', 'the lock chip is there');
  await p.waitForTimeout(400);
  const lockAfter = await lockChip();
  assert.equal(lockAfter.pressed, 'false', 'the lock chip does not claim a lock the store refused: ' + JSON.stringify(lockAfter));
  assert.doesNotMatch(lockAfter.aria, /Locked/, 'and its name is the unlocked one: ' + JSON.stringify(lockAfter));
  assert.equal(await locked(), false, 'the store holds no lock');
  await unfill();
  assert.equal(await clickLock(), 'clicked', 'the same chip with room');
  await p.waitForTimeout(400);
  assert.equal((await lockChip()).pressed, 'true', 'the chip shows the lock: ' + JSON.stringify(await lockChip()));
  assert.equal(await locked(), true, 'and the store holds it');

  assert.deepEqual(errors, []);
  console.log('PASS a refused pin or lock leaves the row as it was, and both still land with room');
}).catch(e => { console.error(e); process.exitCode = 1; });
