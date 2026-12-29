// Importing a Google history file into a nearly full Watch later stopped at 50 and the toast counted only what
// went in, so the videos left out were never named.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const later = [];
    for (let i = 1; i <= 48; i++) later.push({ id: 'later' + String(i).padStart(6, '0'), title: 'parked ' + i, ts: 1700000000000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent && seen.indexOf(t.textContent) < 0) seen.push(t.textContent); }, 100);
    document.getElementById('hxBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const entries = [];
    for (let i = 1; i <= 5; i++) entries.push({ title: 'Watched lesson ' + i, titleUrl: 'https://www.youtube.com/watch?v=hxitem' + String(i).padStart(5, '0'), time: new Date(Date.now() - i * 3600000).toISOString() });
    const file = new File([JSON.stringify(entries)], 'watch-history.json', { type: 'application/json' });
    const fi = document.getElementById('hxFile');
    Object.defineProperty(fi, 'files', { value: [file], configurable: true });
    fi.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
    const addB = document.getElementById('hxAdd');
    if (!addB || addB.hidden) { clearInterval(iv); return resolve({ toast: 'add button not ready', n: -1 }); }
    addB.click();
    for (let i = 0; i < 40 && !seen.some(t => /did not fit/.test(t)); i++) await new Promise(r => setTimeout(r, 150));
    clearInterval(iv);
    let n = -1; try { n = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.length; } catch (e) {}
    resolve({ toast: seen.join(' | '), n });
  }));
  assert.equal(out.n, 50, 'Watch later stops at fifty: ' + out.n + ' / ' + String(out.toast).slice(0, 100));
  assert.match(out.toast, /3 more did not fit/, 'the videos left out are named: ' + String(out.toast).slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a history-file import names the videos Watch later could not take');
}).catch(e => { console.error(e); process.exitCode = 1; });
