// Round 9552 (w2): the Library check card's one promise with a way back - deleting the empty playlists offers Undo.
//
// The card said "finds empty playlists (one tap removes them, with Undo)" and nothing measured it. This does: seed one
// empty playlist beside a real one, open the card, take the one tap, then take the Undo it offers and require the
// empty playlist to be back - and the kept one untouched the whole way.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Empty one', items: [] },
      { name: 'Kept', items: [{ id: 'dQw4w9WgXcQ', title: 'A video' }] },
    ]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('libCheckCard'); if (c) c.open = true;
  });
  await p.waitForTimeout(800);

  const names = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map((x) => x && x.name); } catch (e) { return ['unreadable']; } });
  const cardText = () => p.evaluate(() => ((document.getElementById('libCheckCard') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const clickChip = (label) => p.evaluate((want) => {
    const b = [].slice.call(document.querySelectorAll('#libCheckCard button')).filter((x) => (x.textContent || '').trim() === want)[0];
    if (b) { b.click(); return true; } return false;
  }, label);

  assert.deepEqual(await names(), ['Empty one', 'Kept'], 'both playlists are there to start');
  assert.match(await cardText(), /Empty playlists:\s*1/, 'the card counts the empty one: ' + (await cardText()).slice(0, 200));

  assert.equal(await clickChip('Delete empty playlists'), true, 'the card offers the one tap');
  await p.waitForTimeout(600);
  assert.deepEqual(await names(), ['Kept'], 'the empty playlist is gone and the kept one stays');
  assert.match(await cardText(), /Empty playlists deleted:\s*1/, 'and the card says what it did');

  const undo = await p.evaluate(() => {
    const b = document.querySelector('#vpToast .vp-undo');
    if (!b) return false;
    b.click(); return true;
  });
  assert.equal(undo, true, 'the toast offers Undo for it');
  await p.waitForTimeout(800);
  assert.deepEqual(await names(), ['Empty one', 'Kept'], 'Undo puts the empty playlist back, in its place');
  assert.match(await cardText(), /Empty playlists:\s*1/, 'and the card counts it again');

  assert.deepEqual(errors, []);
  console.log('PASS deleting the empty playlists offers an Undo that puts them back');
}).catch((e) => { console.error(e); process.exitCode = 1; });
