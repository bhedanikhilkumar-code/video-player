// Run: node tests/round10092-a-refused-add-queue-leaves-the-playlist.browser.cjs
// Round 10092: the Add queue chip pushes the queue's videos into the playlist and only speaks when the write lands, so a
// refused write left them on the card while the store still held the old list. This write grows the store, so a real fill
// refuses it - no injection needed. The rows are only appended, so the list as it was is the exact restore.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4];
    let n = 0;
    for (const sz of sizes) { for (let i = 0; i < 400; i++) { try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { break; } } }
    for (const sz of [512, 128, 64, 32, 16, 8, 4, 2, 1]) { try { localStorage.setItem('tight' + sz, 'x'.repeat(sz)); } catch (e) {} }
    let full = false; try { localStorage.setItem('probe', 'x'); localStorage.removeItem('probe'); } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => /^(filler|tight)/.test(k)).forEach(k => localStorage.removeItem(k)); });
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  // the cover mosaic is the playlist's first four videos: its images are the count a person sees on the card
  const countOnCard = () => p.evaluate(() => String(document.querySelectorAll('.pl-cover img').length));
  const click = () => p.evaluate(() => {
    // Round (w2, guard hygiene): the chip was looked for by a label the app no longer uses ("Add queue:") and among every
    // button in the document. Its own name is "Add the queue to this playlist", and it is the one inside the playlist card.
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
      .filter(x => /^Add the queue to this playlist:/.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());

  assert.equal(await countOnCard(), '1', 'the card starts at one video');
  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  assert.equal(await click(), 'clicked', 'the Add queue chip is there');
  await p.waitForTimeout(400);
  assert.equal(await countOnCard(), '1', 'a refused add leaves the playlist as it was: ' + JSON.stringify(await countOnCard()));
  assert.deepEqual(await stored(), ['aaaaaaaaaaa'], 'and the store still holds only the original row');
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.equal(await countOnCard(), '1', 'the card after the refusal matches what a reload shows');

  await unfill();
  assert.equal(await click(), 'clicked', 'the same chip with room');
  await p.waitForTimeout(400);
  assert.deepEqual(await stored(), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'], 'the queue joined the playlist: ' + JSON.stringify(await stored()));
  assert.equal(await countOnCard(), '3', 'and the card shows three: ' + JSON.stringify(await countOnCard()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused Add queue leaves the playlist as it was, and a real add still adds');
}).catch(e => { console.error(e); process.exitCode = 1; });
