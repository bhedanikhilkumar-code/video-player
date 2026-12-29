// Round 9337: Play unwatched and Playing Music read the queue write before they claim it.
//
// Play on a playlist card has read its save since round 7441: the queue is saved first, the result is kept, and the
// note and its Undo go up only when the write landed. Two neighbours were left behind - Play unwatched in the same
// dialog, and Playing Music from the Music playlist - and both put the note up BEFORE the save was even attempted, so
// a refused write announced a queue the device did not have, with an Undo that would "restore" a queue that had never
// been replaced. Both read the result now, the way their sibling does.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'aaaaaaaaaa1', title: 'A', dur: 600 }, { id: 'bbbbbbbbbb1', title: 'B', dur: 600 }], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'aaaaaaaaaa1', title: 'A' }, { id: 'bbbbbbbbbb1', title: 'B' }] }]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => {
    window.__toasts9337 = [];
    (function poll() {
      const t = document.getElementById('vpToast');
      const s = t && (t.querySelector('.vp-toast-text3391') || t);
      const x = s ? s.textContent : '';
      if (x && window.__toasts9337[window.__toasts9337.length - 1] !== x) window.__toasts9337.push(x);
      setTimeout(poll, 100);
    })();
  });
  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9337) window.__origSet9337 = Storage.prototype.setItem;
    window.__denyKey9337 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9337 && kk === window.__denyKey9337) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9337.call(this, kk, vv);
    };
  }, key);
  const playUnwatched = () => p.evaluate(async () => {
    const card = document.getElementById('plList');
    const panel = card && card.closest('details');
    if (panel && !panel.open) panel.open = true;
    const more = document.querySelector('#plList [data-playlist-index="0"] .pl-more-btn') || document.querySelector('#plList .pl-more-btn');
    if (!more) return { msg: 'no playlist row' };
    more.click();
    await new Promise(r => setTimeout(r, 400));
    const btn = Array.prototype.slice.call(document.querySelectorAll('button')).filter(b => (b.textContent || '').trim() === 'Play unwatched')[0];
    if (!btn) return { msg: 'no Play unwatched button' };
    btn.click();
    await new Promise(r => setTimeout(r, 1500));
    return {
      queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id),
      toasts: window.__toasts9337.slice()
    };
  });

  await denyKey('vp-library.v1');
  const refused = await playUnwatched();
  assert.ok(!refused.msg, 'the dialog offers Play unwatched: ' + JSON.stringify(refused.msg || ''));
  const refusedSaid = refused.toasts.filter(t => /Playing the unwatched videos of/.test(t));
  assert.equal(refusedSaid.length, 0, 'a queue the device refused is not announced as playing: ' + JSON.stringify(refusedSaid));
  assert.deepEqual(refused.queue, [], 'and the device queue is still empty: ' + JSON.stringify(refused.queue));

  // Room again: the same tap fills the queue and says so.
  await denyKey(null);
  await p.waitForTimeout(7000);
  await p.evaluate(() => { window.__toasts9337.length = 0; });
  const done = await playUnwatched();
  const doneSaid = done.toasts.filter(t => /Playing the unwatched videos of/.test(t));
  assert.equal(doneSaid.length, 1, 'a queue that landed is announced once: ' + JSON.stringify(doneSaid));
  assert.deepEqual(done.queue, ['aaaaaaaaaa1', 'bbbbbbbbbb1'], 'and the device queue holds the playlist: ' + JSON.stringify(done.queue));

  assert.deepEqual(errors, []);
  console.log('PASS an unwatched play reads the queue write before it claims it');
}).catch(e => { console.error(e); process.exitCode = 1; });
