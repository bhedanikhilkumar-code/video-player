// Round PENDING (worker 19), driven: a confirmed restore writes two stores - the library and the playlists - and checked neither
// verdict. With the playlist store refusing writes, the library write landed and the playlists stayed as they were, while the card
// said "Lists restored." The restore now puts both back and says nothing changed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [],
      queue: [{ id: 'qqqqqqqqqq1', title: 'Q1' }], qcur: 'qqqqqqqqqq1'
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'PLA', items: [] }]));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: Date.now(), kind: 'manual', d: {
      queue: [{ id: 'qqqqqqqqqq9', title: 'Q9' }], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [],
      playlists: [{ name: 'PLFROM POINT', items: [] }]
    } }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const before = await p.evaluate(() => ({
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((r) => r.id),
    playlists: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name)
  }));

  // the playlist store refuses writes from here on
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-playlists.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return orig.call(this, k, v);
    };
  });
  await p.evaluate(() => {
    const c = document.querySelector('#restoreCard');
    const rows = [...c.querySelectorAll('.row')].filter((r) => r.querySelector('button'));
    const mine = rows.filter((r) => /Saved by you/.test(r.textContent || ''));
    const target = mine[0] || rows[0];
    const b = target && [...target.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'Restore');
    if (b) b.click();
  });
  await p.waitForTimeout(500);
  const confirmed = await p.evaluate(() => {
    const m = [...document.querySelectorAll('[role="dialog"], .modal, .confirm')].filter((x) => x.offsetParent !== null).pop();
    if (!m) return 'no modal';
    const b = [...m.querySelectorAll('button')].find((x) => /restore|yes|replace|confirm/i.test(x.textContent || ''));
    if (!b) return 'no confirm'; b.click(); return 'confirmed';
  });
  assert.equal(confirmed, 'confirmed', 'the restore was confirmed: ' + confirmed);
  await p.waitForTimeout(1200);

  const after = await p.evaluate(() => ({
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((r) => r.id),
    playlists: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name),
    msg: (document.querySelector('#rpMsg') || {}).textContent || ''
  }));
  assert.deepEqual(after.queue, before.queue, 'the library is put back when the playlists cannot be written: ' + JSON.stringify(after));
  assert.deepEqual(after.playlists, before.playlists, 'and the playlists are untouched: ' + JSON.stringify(after));
  assert.match(after.msg, /nothing was changed/i, 'the card says nothing was changed rather than "Lists restored": ' + JSON.stringify(after));
  console.log('PASS a restore is not half applied (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
