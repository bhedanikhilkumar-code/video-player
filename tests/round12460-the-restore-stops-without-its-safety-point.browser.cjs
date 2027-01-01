// Round PENDING (worker 19), driven: the restore-point confirm promises "Your current lists are saved as a restore point
// first". When that save is refused, the restore must stop and say so rather than replace a list whose safety copy does not
// exist. Measured on the tree before this round: the lists were replaced and the newer rows were gone, with no message.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [{ id: 'lllllllll01', title: 'L1' }],
      queue: [{ id: 'qqqqqqqqqq1', title: 'Q1' }], qcur: 'qqqqqqqqqq1'
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'PL1', items: [] }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(350);
  await p.evaluate(() => {
    const c = document.querySelector('#restoreCard');
    const b = c && [...c.querySelectorAll('button')].find((x) => /save a restore point now/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1'));
    l.favs.push({ id: 'ffffffffff2', title: 'F2' });
    l.queue.push({ id: 'qqqqqqqqqq2', title: 'Q2' });
    localStorage.setItem('vp-library.v1', JSON.stringify(l));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(350);

  const before = await p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { favs: (l.favs || []).map((f) => f.id), queue: (l.queue || []).map((r) => r.id) };
  });

  // the safety point cannot be written from here on
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-restorepoints.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return orig.call(this, k, v);
    };
  });

  await p.evaluate(() => {
    const c = document.querySelector('#restoreCard');
    const rows = [...c.querySelectorAll('div')].filter((r) => /Restore/.test(r.textContent || '') && r.querySelector('button'));
    const b = rows[0] && [...rows[0].querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'Restore');
    if (b) b.click();
  });
  await p.waitForTimeout(400);
  const confirmed = await p.evaluate(() => {
    const m = [...document.querySelectorAll('[role="dialog"], .modal, .confirm')].filter((x) => x.offsetParent !== null).pop();
    if (!m) return 'no modal';
    const b = [...m.querySelectorAll('button')].find((x) => /restore|yes|replace|confirm/i.test(x.textContent || ''));
    if (!b) return 'no confirm';
    b.click(); return 'confirmed';
  });
  assert.equal(confirmed, 'confirmed', 'the restore was confirmed: ' + confirmed);
  await p.waitForTimeout(800);

  const after = await p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      favs: (l.favs || []).map((f) => f.id), queue: (l.queue || []).map((r) => r.id),
      msg: (document.querySelector('#rpMsg') || {}).textContent || ''
    };
  });
  assert.deepEqual(after.favs, before.favs, 'the favourites are untouched when the safety point cannot be saved: ' + JSON.stringify(after));
  assert.deepEqual(after.queue, before.queue, 'the queue is untouched too: ' + JSON.stringify(after));
  assert.match(after.msg, /Could not save your current lists first/,
    'and the card says why nothing was restored: ' + JSON.stringify(after.msg));
  console.log('PASS the restore stops when its safety point cannot be saved (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
