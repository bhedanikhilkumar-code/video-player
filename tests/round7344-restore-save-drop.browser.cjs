// The restore-points card keeps six points. Saving a seventh silently dropped the oldest and the
// card still said "Restore point saved." - the loss is named now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const pts = [];
    for (let i = 1; i <= 6; i++) pts.push({ ts: 1700000000000 - i * 1000, kind: 'manual', d: { queue: [], favs: [{ id: 'old' + String(i).padStart(8, '0'), title: 'old ' + i, dur: 600 }], later: [], playlists: [] } });
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify(pts));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'seedvid00001', title: 'queued one', dur: 600 }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').length);
  assert.equal(before, 6, 'the card starts full at six: ' + before);
  const out = await p.evaluate(() => new Promise(resolve => {
    try { window.vpConfirm = null; } catch (e) {}
    const clr = document.getElementById('qClearBtn273');
    if (clr) clr.click();
    setTimeout(() => {
      const b = document.getElementById('rpSave');
      if (!b) return resolve({ msg: 'no save button', n: -1, kind: '' });
      b.click();
      const seen = [];
      const iv = setInterval(() => { const m = document.getElementById('rpMsg'); if (m && m.textContent) seen.push(m.textContent); }, 50);
      setTimeout(() => {
        clearInterval(iv);
        let arr = []; try { arr = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]'); } catch (e) {}
        resolve({ msg: seen.join(' | '), n: arr.length, kind: (arr[0] && arr[0].kind) || '' });
      }, 900);
    }, 300);
  }));
  assert.equal(out.n, 6, 'the card stays at six points: ' + out.n);
  assert.equal(out.kind, 'manual', 'the point just saved is the one kept: ' + out.kind);
  assert.match(out.msg, /The oldest point was dropped/, 'the drop is named: ' + out.msg.slice(0, 120));
  assert.deepEqual(errors, []);
  console.log('PASS saving a seventh restore point says the oldest was dropped');
}).catch(e => { console.error(e); process.exitCode = 1; });
