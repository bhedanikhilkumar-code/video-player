// Round PENDING (worker 19), driven: restoring a single list from a point ignored both the safety point's verdict and the store
// write's, then said "Lists restored." The full restore learned this in 12460 and 12499; this is the same handler one door along.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const seed = async (pts) => {
    await p.evaluate((points) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [],
        queue: [{ id: 'qqqqqqqqqq1', title: 'Q1' }], qcur: 'qqqqqqqqqq1'
      }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'PLA', items: [] }]));
      localStorage.setItem('vp-restorepoints.v1', JSON.stringify(points));
    }, pts);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(500);
  };
  const point = (q, pl) => [{ ts: Date.now(), kind: 'manual', d: {
    queue: [{ id: q, title: q }], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [],
    playlists: [{ name: pl, items: [] }]
  } }];
  const pressOne = async (listName) => {
    // open the peek on the point that was saved by hand, where the per-list restore chips live
    const opened = await p.evaluate(() => {
      const c = document.querySelector('#restoreCard');
      const rows = [...c.querySelectorAll('.row')].filter((r) => r.querySelector('button'));
      const mine = rows.filter((r) => /Saved by you/.test(r.textContent || ''));
      const target = mine[0] || rows[0];
      if (!target) return 'no row';
      const b = [...target.querySelectorAll('button')].find((x) => /peek/i.test(x.textContent || ''));
      if (!b) return 'no peek chip';
      b.click(); return 'peeked';
    });
    if (opened !== 'peeked') return opened;
    await p.waitForTimeout(700);
    return p.evaluate((name) => {
      const b = [...document.querySelectorAll('#restoreCard button')].find((x) => {
        const t = (x.getAttribute('aria-label') || x.textContent || '').toLowerCase();
        return t.indexOf('only this list') >= 0 && t.indexOf(name.toLowerCase()) >= 0;
      });
      if (!b) return 'no only-this-list chip for ' + name;
      b.click();
      return (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40);
    }, listName);
  };
  const confirm = async () => {
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const m = [...document.querySelectorAll('[role="dialog"], .modal, .confirm')].filter((x) => x.offsetParent !== null).pop();
      if (!m) return 'no modal';
      const b = [...m.querySelectorAll('button')].find((x) => /restore|yes|replace|confirm/i.test(x.textContent || ''));
      if (!b) return 'no confirm';
      b.click(); return 'confirmed';
    });
  };

  // the queue branch, with the library store refusing writes
  await seed(point('qqqqqqqqqq9', 'PLA'));
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return orig.call(this, k, v);
    };
  });
  const pressedB = await pressOne('Queue');
  const confB = await confirm();
  await p.waitForTimeout(900);
  const b2 = await p.evaluate(() => ({
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((r) => r.id),
    msg: (document.querySelector('#rpMsg') || {}).textContent || ''
  }));
  console.log('queue branch pressed:', pressedB, '| confirm:', confB);
  assert.deepEqual(b2.queue, ['qqqqqqqqqq1'], 'the queue is untouched when its write is refused: ' + JSON.stringify(b2));
  assert.match(b2.msg, /nothing was changed/i, 'and the card says nothing was changed: ' + JSON.stringify(b2));
  console.log('PASS a single-list restore reads its verdicts');
}).catch((e) => { console.error(e); process.exitCode = 1; });
