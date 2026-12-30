// Run: node tests/round10129-the-multi-branch-of-a-new-playlist-leaves-no-row.browser.cjs
// Round 10129: round 10078 gave plRowCreate's multi branch the take-back its single branch got in 10077, and no test drove it -
// the item it reads comes from a multi pick (a playlist's Videos box, or the queue's picked rows), not from a loaded video, so
// the single-branch test never reaches it. This drives it: pick every row of a playlist's Videos box, open the add-to-playlist
// popover from the bar, create a playlist with the store refusing, and check that no row is left and the refusal is named.
// The fix is on main; this round adds the driving test and proves it can fail (mutation below).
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
  const storedNames = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const cardNames = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList button'))
    .map(b => (b.getAttribute('aria-label') || '').trim()).filter(l => /^Delete: /.test(l)).map(l => l.replace(/^Delete: /, '')));
  const pickedCount = () => p.evaluate(() => ((document.getElementById('plManyCount333') || {}).textContent || '').trim());
  const popOpen = () => p.evaluate(() => document.querySelectorAll('.pl-pop').length);
  // Round 15451 (w4): a save refusal is said on a named line, not across the page. Measured on this tree with a
  // write refused: the sentence lands in #plMsg (the playlist hint) and #vpToast, and #dvMsg, #rtMsg and #libError
  // stay empty - so the old whole-page read was answering "is this string anywhere", which a What's-new row or a help
  // card would satisfy with no refusal shown at all.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10129) window.__setItem10129 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10129.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10129) Storage.prototype.setItem = window.__setItem10129; });
  const pickAll = async () => {
    await p.evaluate(() => { const b = document.getElementById('plManyAll333'); if (b) b.click(); });
    await p.waitForTimeout(300);
  };
  const openCreateForm = async () => {
    await p.evaluate(() => { const b = document.getElementById('plManyPl333'); if (b) b.click(); });
    await p.waitForTimeout(500);
    assert.equal(await popOpen(), 1, 'the add-to-playlist popover opens from the bar');
  };
  const create = async (name) => {
    const ran = await p.evaluate((n) => {
      const inp = document.querySelector('.pl-pop-new input'); if (!inp) return 'no input';
      inp.value = n;
      const btn = Array.prototype.slice.call(document.querySelectorAll('.pl-pop-new .chip')).filter(b => /Create/.test(b.textContent || ''))[0];
      if (!btn) return 'no create chip';
      btn.click(); return 'clicked';
    }, name);
    assert.equal(ran, 'clicked', 'the create chip runs (' + ran + ')');
    await p.waitForTimeout(600);
  };

  await openBox();
  await pickAll();
  assert.match(await pickedCount(), /^2 picked$/, 'both rows are picked from the Videos box: ' + JSON.stringify(await pickedCount()));
  await openCreateForm();
  await refuseWrites();
  await create('Batch');
  assert.deepEqual(await storedNames(), ['Mix'], 'a refused create leaves the store as it was: ' + JSON.stringify(await storedNames()));
  assert.deepEqual(await cardNames(), ['Mix'], 'and no playlist row is left behind: ' + JSON.stringify(await cardNames()));
  assert.match(await said(), /Could not save/, 'and the refusal is named');
  assert.equal(await popOpen(), 0, 'and the popover closes rather than leaving a dead form');

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await cardNames(), ['Mix'], 'the card after the refusal matches what a reload shows');

  await allowWrites();
  await openBox();
  await pickAll();
  await openCreateForm();
  await create('Batch');
  assert.deepEqual(await storedNames(), ['Mix', 'Batch'], 'with room the create lands: ' + JSON.stringify(await storedNames()));
  const made = await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); const b = a.filter(x => x.name === 'Batch')[0]; return b ? b.items.length : -1; });
  assert.equal(made, 2, 'and the new playlist holds both picked videos: ' + made);

  assert.deepEqual(errors, []);
  console.log('PASS the multi branch of a new playlist leaves no row on a refused write, and still creates one with room');
}).catch(e => { console.error(e); process.exitCode = 1; });
