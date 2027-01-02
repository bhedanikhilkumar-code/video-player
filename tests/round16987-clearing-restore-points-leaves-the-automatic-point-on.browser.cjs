// Round 16987 (w3): the storage card says clearing restore points brings the space back, because the app writes a new
// automatic point when it next loads - and then it turns automatic points off in the same press, so nothing comes back
// and the person is never told their automatic points stopped. Clearing leaves that choice alone now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = {
    hist: [{ id: 'H1AAAAAAAA1', title: 'Hist one', dur: 600, ts: Date.now() - 90000, watched: true }],
    later: [], queue: [], favs: [{ id: 'F7AAAAAAAA1', title: 'Fav one', dur: 600, ts: Date.now() - 30000 }],
  };
  await p.addInitScript((s) => {
    try {
      if (sessionStorage.getItem('__seeded99901')) return;
      sessionStorage.setItem('__seeded99901', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify(s));
      localStorage.setItem('vp-restorepoints.v1', JSON.stringify([
        { ts: Date.now() - 3600000, kind: 'auto', d: { queue: [], favs: s.favs, later: [], playlists: [] } },
        { ts: Date.now() - 7200000, kind: 'manual', d: { queue: [], favs: [], later: [], playlists: [] } },
      ]));
    } catch (e) {}
  }, seed);
  await boot();
  await p.waitForTimeout(1200);
  const row = await p.evaluate(() => {
    const c = document.getElementById('storageCard298');
    if (c && c.tagName === 'DETAILS' && !c.open) { c.open = true; c.dispatchEvent(new Event('toggle')); }
    const rows = document.getElementById('storageRows298');
    const r = rows && Array.from(rows.children).find(x => /vp-restorepoints\.v1/.test(x.textContent || ''));
    return r ? (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : null;
  });
  assert.ok(row, 'the card lists the restore points: ' + String(row));
  const said = await p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const r = rows && Array.from(rows.children).find(x => /vp-restorepoints\.v1/.test(x.textContent || ''));
    const b = r && r.querySelector('button');
    if (b) b.click();
    return true;
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = document.querySelector('[data-store298="vp-restorepoints.v1"]'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const gone = await p.evaluate(() => localStorage.getItem('vp-restorepoints.v1'));
  assert.equal(gone, null, 'the press clears the store: ' + String(gone));
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => {
    let rp = null; try { rp = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || 'null'); } catch (e) {}
    let rpOff; try { rpOff = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').rpOff; } catch (e) {}
    return { rp: rp, rpOff: rpOff };
  });
  assert.equal(after.rpOff, undefined, 'and it does not quietly turn automatic points off: rpOff=' + String(after.rpOff));
  assert.ok(Array.isArray(after.rp) && after.rp.length >= 1, 'a new automatic point is there after the reload, as the card says: ' + JSON.stringify(after.rp && after.rp.length));
  assert.equal(after.rp[0].kind, 'auto', 'and it is the automatic one: ' + String(after.rp[0] && after.rp[0].kind));
  assert.deepEqual(errors, []);
  console.log('PASS clearing restore points leaves the automatic point on');
}).catch(error => { console.error(error); process.exitCode = 1; });
