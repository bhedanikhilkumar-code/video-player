// Run: node tests/round10106-a-refused-delete-keeps-the-playlist.browser.cjs
// Round 10106: deleting a playlist takes it out of the list and, on a refused write, only returned - so the playlist was
// gone from the card while the store still held it, and the resume marker the delete had removed was not put back. A
// delete shrinks the store, so a fill cannot refuse it; the refusal is injected on the playlists key.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Keep', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] },
      { name: 'Doomed', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10106) window.__setItem10106 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10106.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10106) Storage.prototype.setItem = window.__setItem10106; });
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  // the card's own rows, read from each row's own Delete button label, in page order
  const onCard = () => p.evaluate(() => Array.prototype.slice.call((document.getElementById('plList') || document).querySelectorAll('button'))
    .map(b => (b.getAttribute('aria-label') || '').trim()).filter(l => /^Delete: /.test(l)).map(l => l.replace(/^Delete: /, '')));
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const del = async (name) => {
    await p.evaluate((n) => {
      const b = Array.prototype.slice.call((document.getElementById('plList') || document).querySelectorAll('button')).filter(x => (x.getAttribute('aria-label') || '') === 'Delete: ' + n)[0];
      if (b) b.click();
    }, name);
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const btns = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg button'));
      const ok = btns.filter(b => /^Delete$/i.test((b.textContent || '').trim()))[0] || btns[btns.length - 1];
      if (ok) ok.click();
    });
    await p.waitForTimeout(500);
  };

  assert.deepEqual(await onCard(), ['Keep', 'Doomed'], 'both playlists start on the card: ' + JSON.stringify(await onCard()));
  await refuseWrites();
  await del('Keep');
  assert.deepEqual(await stored(), ['Keep', 'Doomed'], 'a refused delete leaves the store as it was: ' + JSON.stringify(await stored()));
  assert.deepEqual(await onCard(), ['Keep', 'Doomed'], 'and the card still shows the playlist: ' + JSON.stringify(await onCard()));
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await onCard(), ['Keep', 'Doomed'], 'the card after the refusal matches what a reload shows');

  await allowWrites();
  await del('Keep');
  assert.deepEqual(await stored(), ['Doomed'], 'with room the delete lands: ' + JSON.stringify(await stored()));
  assert.deepEqual(await onCard(), ['Doomed'], 'and the card shows one playlist: ' + JSON.stringify(await onCard()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused delete keeps the playlist, and a delete that lands still deletes');
}).catch(e => { console.error(e); process.exitCode = 1; });
