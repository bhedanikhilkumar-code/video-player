// The chapter cap toast said "the oldest file's chapters were dropped", but the store keeps its keys in
// insertion order, not by age, so the message named nothing the user could check. It names the file now.
const assert = require('node:assert/strict');
const seed = () => { const o = {}; for (let i = 1; i <= 50; i++) o['cc' + String(i).padStart(9, '0')] = [{ t: 5, n: 'chapter ' + i }]; return o; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(c => {
    localStorage.setItem('vp-chapters.v1', JSON.stringify(c));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  }, seed());
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpPlayUrl('about:blank#new-file', 'newfile.mp4|12345'); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.getElementById('lpChAdd'); if (b && !b.disabled) b.click(); });
  const out = await p.evaluate(() => new Promise(resolve => {
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent) seen.push(t.textContent); }, 60);
    setTimeout(() => { clearInterval(iv); resolve({ toast: seen.join(' | ') }); }, 900);
  }));
  assert.match(out.toast, /cc000000001/, 'the dropped file is named: ' + out.toast.slice(0, 200));
  assert.ok(!/oldest/.test(out.toast), 'no claim about which list is oldest: ' + out.toast.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS the chapter cap names the file whose list was dropped');
}).catch(e => { console.error(e); process.exitCode = 1; });
