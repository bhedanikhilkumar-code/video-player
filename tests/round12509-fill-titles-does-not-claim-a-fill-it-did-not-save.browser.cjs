// Round PENDING (worker 19), driven: the library check's Fill titles button saves two stores and then reports "Titles filled: N".
// With both stores refusing writes it said exactly that over titles that were never saved. It now puts the titles back and says
// nothing was saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [{ id: 'vvvvvvvvvv1', title: 'Real Title' }], later: [],
      queue: [{ id: 'vvvvvvvvvv1', title: '' }], qcur: 'vvvvvvvvvv1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('details')].find((x) => /library check/i.test((x.textContent || '').slice(0, 60)));
    if (d) d.open = true;
  });
  await p.waitForTimeout(300);
  const before = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((r) => r.id + ':' + (r.title || '')));

  // both stores refuse writes
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1' || k === 'vp-playlists.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return orig.call(this, k, v);
    };
  });
  await p.evaluate(() => {
    const d = [...document.querySelectorAll('details')].find((x) => /library check/i.test((x.textContent || '').slice(0, 60)));
    const b = d && [...d.querySelectorAll('button')].find((x) => /fill titles/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((r) => r.id + ':' + (r.title || '')),
    domTitles: [...document.querySelectorAll('#queueList .lib-item')].map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)),
    msg: (document.querySelector('#lcMsg') || {}).textContent || ''
  }));
  assert.deepEqual(after.queue, before, 'the store keeps the titles it had: ' + JSON.stringify(after));
  assert.match(after.msg, /nothing was changed/i, 'and the card says nothing was saved rather than "Titles filled": ' + JSON.stringify(after));
  assert.doesNotMatch(after.msg, /Titles filled/, 'it does not claim a fill: ' + JSON.stringify(after));
  console.log('PASS fill titles does not claim a fill it did not save (' + JSON.stringify(after.msg) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
