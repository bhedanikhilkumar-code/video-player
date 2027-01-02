// "Save all to Watch later" stops at the 50-video cap but the toast counted only what went in, and when
// nothing fitted it claimed everything was already saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (laterN, queueN) => {
    const later = [];
    for (let i = 1; i <= laterN; i++) later.push({ id: 'later' + String(i).padStart(6, '0'), title: 'parked ' + i, ts: 1700000000000 });
    const queue = [];
    for (let i = 1; i <= queueN; i++) queue.push({ id: 'queue' + String(i).padStart(6, '0'), title: 'queued ' + i, dur: 600 });
    return { later, queue };
  };
  await p.evaluate(s => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: s.queue, favs: [], later: s.later, hist: [] })); }, seed(48, 4));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(resolve => {
    const b = document.getElementById('queueToLaterBtn');
    if (!b) return resolve({ toast: 'no button', n: -1 });
    b.click();
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent) seen.push(t.textContent); }, 60);
    setTimeout(() => { clearInterval(iv); let n = -1; try { n = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.length; } catch (e) {} resolve({ toast: seen.join(' | '), n }); }, 700);
  }));
  assert.equal(out.n, 50, 'Watch later stops at fifty: ' + out.n);
  assert.match(out.toast, /2 left out/, 'the videos that did not fit are named: ' + out.toast.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS saving the queue to Watch later names the videos that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
