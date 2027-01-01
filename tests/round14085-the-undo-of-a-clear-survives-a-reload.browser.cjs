// Round 14085 (w19): the Undo a clear offers survives a reload.
//
// Measured before this round: the queue's clear put its rows back only while the page that cleared them stayed open. The
// note and its Undo chip are gone after a reload, and the store is empty - so the way back is to remember three titles
// and add them again by hand. This drives the app's own clear button, reloads the page for real, and asks the reloaded
// page for the Undo chip; then it takes that chip and reads the queue the page boots with.
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const ROWS = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
  const FAVS = [{ id: 'ddddddddddd', title: 'Fav one' }, { id: 'eeeeeeeeeee', title: 'Fav two' }];
  const ids = ROWS.map((r) => r.id);
  const lists = () => p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (v.queue || []).map((x) => x.id), favs: (v.favs || []).map((x) => x.id) };
  });
  const chip = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const b = [...document.querySelectorAll('button,a')].filter(vis).find((x) => /undo \(alt\+z\)/i.test(x.textContent || ''));
    return b ? { label: String(b.textContent || '').trim(), aria: String(b.getAttribute('aria-label') || '') } : null;
  });
  const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? String(t.textContent || '').trim().slice(0, 160) : ''; });
  const shown = () => p.evaluate(() => document.querySelectorAll('#queueList > li').length);

  await boot();
  await p.evaluate(({ rows, favs }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: favs, later: [], hist: [], playlists: [] }));
  }, { rows: ROWS, favs: FAVS });
  await boot();
  const before = await lists();
  assert.deepEqual(before.queue, ids, 'the queue holds the three seeded rows: ' + JSON.stringify(before));

  await p.evaluate(() => { window.vpConfirm = async () => true; });
  await p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(1000);
  const cleared = await lists();
  assert.equal(cleared.queue.length, 0, 'the clear emptied the queue: ' + JSON.stringify(cleared));
  const chipNow = await chip();
  assert.ok(chipNow, 'the clear offers its undo on the page that cleared: ' + JSON.stringify(chipNow));

  // A real reload. The promise is that the undo is still there on the other side of it.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(4200);
  const afterReload = await lists();
  assert.equal(afterReload.queue.length, 0, 'the reload shows the queue still cleared, so the undo has work to do: ' + JSON.stringify(afterReload));
  const chipReloaded = await chip();
  const saidAfterReload = await note();
  assert.ok(chipReloaded, 'the undo of a clear is still offered after a reload: ' + JSON.stringify(chipReloaded));

  // Take it. The record is finished at boot, before the page reads the store, so the rows are there with the page.
  await Promise.all([
    p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => null),
    p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
      const b = [...document.querySelectorAll('button,a')].filter(vis).find((x) => /undo \(alt\+z\)/i.test(x.textContent || ''));
      if (b) b.click();
    })
  ]);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
  await p.waitForTimeout(2600);
  const back = await lists();
  const rowsShown = await shown();
  const said = await note();
  assert.deepEqual(back.queue, ids, 'the undo puts the three rows back after the reload: ' + JSON.stringify(back));
  assert.ok(rowsShown >= 3, 'and the queue on the page shows them: ' + rowsShown + ' row(s)');

  console.log('PASS undo-reload chipAfterReload=' + JSON.stringify(chipReloaded) + ' noteAfterReload=' + JSON.stringify(saidAfterReload)
    + ' rowsBack=' + JSON.stringify(back.queue) + ' rowsShown=' + rowsShown + ' note=' + JSON.stringify(said));
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
