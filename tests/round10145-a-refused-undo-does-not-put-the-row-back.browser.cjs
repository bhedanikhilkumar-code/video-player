// Run: node tests/round10145-a-refused-undo-does-not-put-the-row-back.browser.cjs
// Round 10145: a playlist row's Undo ("Back in the playlist.") wrote the row back and never read the write, so a refused save left
// the row on the page and not in the store - the same lie the removal itself had before round 10002, one press later. The delete
// chip's own Undo already names a restore it could not make; this is its neighbour.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForFunction(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length > 0, null, { timeout: 5000 });
    await p.waitForTimeout(900);
  };
  const rows = () => p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (a[0] && a[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const undoShown = () => p.evaluate(() => !!document.querySelector('.vp-undo'));
  // Round 15451 (w4): a save refusal is said on a named line, not across the page. Measured on this tree with a
  // write refused: the sentence lands in #plMsg (the playlist hint) and #vpToast, and #dvMsg, #rtMsg and #libError
  // stay empty - so the old whole-page read was answering "is this string anywhere", which a What's-new row or a help
  // card would satisfy with no refusal shown at all.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const removeFirst = async () => {
    await p.evaluate(() => { const b = document.querySelector('#plList .plv-box .plv-row[data-vid] button[aria-label^="Remove from playlist"]'); if (b) b.click(); });
    await p.waitForTimeout(700);
  };
  const undo = async () => {
    await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
    await p.waitForTimeout(700);
  };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10145) window.__setItem10145 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10145.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10145) Storage.prototype.setItem = window.__setItem10145; });

  await openBox();
  await removeFirst();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'the removal lands while the device has room: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), 1, 'and the box shows one row: ' + await rows());
  assert.equal(await undoShown(), true, 'and the toast offers the Undo');

  await refuseWrites();
  await undo();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'a refused undo leaves the store as it was: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), 1, 'and the box does not show a row the store never took: ' + await rows());
  assert.match(await said(), /Could not save/, 'and the refusal is named');

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await openBox();
  assert.equal(await rows(), 1, 'the box after the refusal matches what a reload shows');

  await allowWrites();
  const before = await stored();
  const beforeRows = await rows();
  await removeFirst();
  assert.notDeepEqual(await stored(), before, 'the removal lands while the device has room: ' + JSON.stringify(await stored()));
  await undo();
  assert.deepEqual(await stored(), before, 'with room the undo puts the row back where the store had it: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), beforeRows, 'and the box shows the rows it had: ' + await rows());

  assert.deepEqual(errors, []);
  console.log('PASS a refused undo does not put the row back, and an undo that lands still restores it');
}).catch(e => { console.error(e); process.exitCode = 1; });
