// Importing a restore-point file with more points than the card can hold said "10 restore points
// imported" while only six were kept - the same overcount the bin and history imports had.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(resolve => {
    const pts = [];
    for (let i = 1; i <= 10; i++) pts.push({ ts: 1700000000000 + i, kind: 'manual', d: { queue: [], favs: [{ id: 'rp' + String(i).padStart(9, '0'), title: 'video ' + i, dur: 600 }], later: [], playlists: [] } });
    const file = new File([JSON.stringify({ vpRestorePoints484: pts })], 'points.json', { type: 'application/json' });
    const inp = document.getElementById('rpImportFile483');
    Object.defineProperty(inp, 'files', { value: [file], configurable: true });
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    const seen = [];
    const iv = setInterval(() => { const m = document.getElementById('rpMsg'); if (m && m.textContent) seen.push(m.textContent); }, 50);
    setTimeout(() => {
      clearInterval(iv);
      let n = 0; try { n = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').length; } catch (e) {}
      resolve({ msg: seen.join(' | '), n });
    }, 1200);
  }));
  assert.equal(out.n, 6, 'the card keeps six points: ' + out.n);
  assert.match(out.msg, /6 restore points imported/, 'the count is what was kept: ' + out.msg);
  assert.match(out.msg, /4 did not fit/, 'the drop is named: ' + out.msg);
  assert.deepEqual(errors, []);
  console.log('PASS a restore-point import past the six-point cap reports what was kept');
}).catch(e => { console.error(e); process.exitCode = 1; });
