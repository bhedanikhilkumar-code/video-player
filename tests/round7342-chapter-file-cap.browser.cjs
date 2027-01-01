// Chapters are saved per file, 50 files at most. Adding a chapter to the 51st file dropped the
// oldest file's chapter list with no word at all - the list just shrank. The cap still applies, and
// the drop is named now.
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
  const clicked = await p.evaluate(() => { const b = document.getElementById('lpChAdd'); if (!b || b.disabled) return 'chip disabled'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the add chapter chip works once a file is open');
  const out = await p.evaluate(() => new Promise(resolve => {
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent) seen.push(t.textContent); }, 60);
    setTimeout(() => { clearInterval(iv); const c = JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}'); resolve({ toast: seen.join(' | '), n: Object.keys(c).length, mine: Array.isArray(c['newfile.mp4|12345']) }); }, 900);
  }));
  assert.equal(out.n, 50, 'the store stays at fifty files: ' + out.n);
  assert.ok(out.mine, 'the new file keeps its chapter');
  assert.match(out.toast, /Chapter lists are full at 50 files/, 'the drop is named: ' + out.toast.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a chapter list past the fifty-file cap says the oldest was dropped');
}).catch(e => { console.error(e); process.exitCode = 1; });
