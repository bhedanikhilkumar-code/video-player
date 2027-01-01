// The Select videos panel stopped at the 50-video caps silently: "Add to queue" said "Added to the queue 2"
// for four ticked rows (and "Already in that list." when the queue was full), and Move left rows behind
// without a word. Both name the rows that did not fit now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const mk = (pre, n) => { const a = []; for (let i = 1; i <= n; i++) a.push({ id: pre + String(i).padStart(6, '0'), title: pre + ' ' + i, ts: 1700000000000, dur: 600 }); return a; };
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: mk('qitem', 48), favs: mk('fitem', 4), later: mk('later', 48), hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent && seen.indexOf(t.textContent) < 0) seen.push(t.textContent); }, 100);
    const click = id => { const b = document.getElementById(id); if (b) b.click(); return !!b; };
    click('selBtn');
    await new Promise(r => setTimeout(r, 300));
    click('selAll');
    await new Promise(r => setTimeout(r, 200));
    click('selQueue');
    await new Promise(r => setTimeout(r, 900));
    click('selAll');
    await new Promise(r => setTimeout(r, 200));
    click('selMove');
    for (let i = 0; i < 120 && !(seen.some(t => /left out/.test(t)) && seen.some(t => /stayed/.test(t))); i++) await new Promise(r => setTimeout(r, 150));
    clearInterval(iv);
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    resolve({ toast: seen.join(' | '), q: (lib.queue || []).length, later: (lib.later || []).length, favs: (lib.favs || []).length });
  }));
  assert.equal(out.q, 50, 'the queue stops at fifty: ' + out.q);
  assert.equal(out.later, 50, 'Watch later stops at fifty: ' + out.later);
  assert.match(out.toast, /2 left out - the queue holds 50 videos/, 'the queue add names what did not fit: ' + out.toast.slice(0, 200));
  assert.match(out.toast, /2 stayed - Watch later is full at 50/, 'the move names what stayed: ' + out.toast.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS the select panel names the rows its add and move cannot fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
