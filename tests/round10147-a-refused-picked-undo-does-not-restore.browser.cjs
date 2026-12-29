// Run: node tests/round10147-a-refused-picked-undo-does-not-restore.browser.cjs
// Round 10147: the bar's Remove over picked rows was repaired so a refused write leaves the rows where the store has them. One press
// later the same lie was still there: its Undo ("Playlists restored.") put every snapshot back, saved, and never read the write, so a
// refused save showed the rows back on the page and not in the store. The row remove's own Undo got this repair last round; this is
// its neighbour.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, plMany333: true }));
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
  // Round 15464 (w4): a save refusal is said on a named line, not across the page. Measured with a write refused:
  // the sentence lands in #plMsg (the playlist hint) and #vpToast; #dvMsg, #rtMsg and #libError stay empty. A
  // whole-page read answers "is this string anywhere", which a What's-new row or a help card would satisfy with no
  // refusal shown, and it cannot say which line spoke.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const pickFirst = async () => {
    await p.evaluate(() => { const b = document.querySelector('#plList .plv-box .plv-row[data-vid] .pl-pick-box333'); if (b) b.click(); });
    await p.waitForTimeout(300);
  };
  const remove = async () => { await p.evaluate(() => { const b = document.getElementById('plManyRm333'); if (b) b.click(); }); await p.waitForTimeout(700); };
  const undo = async () => { await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); }); await p.waitForTimeout(700); };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10147) window.__setItem10147 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10147.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10147) Storage.prototype.setItem = window.__setItem10147; });

  await openBox();
  await pickFirst();
  await remove();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'the picked remove lands while the device has room: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), 1, 'and the box shows one row: ' + await rows());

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
  await pickFirst();
  await remove();
  assert.notDeepEqual(await stored(), before, 'the removal lands again with room: ' + JSON.stringify(await stored()));
  await undo();
  assert.deepEqual(await stored(), before, 'and with room the undo restores what the store had: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), beforeRows, 'and the box shows the rows it had: ' + await rows());

  assert.deepEqual(errors, []);
  console.log('PASS a refused picked undo does not restore, and an undo that lands still restores');
}).catch(e => { console.error(e); process.exitCode = 1; });
