// "Queue playlist unwatched" stops at the 50-video queue cap silently, and when nothing fitted it said
// everything was watched or already queued.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const items = [];
    for (let i = 1; i <= 10; i++) items.push({ id: 'unwitem' + String(i).padStart(4, '0'), title: 'lesson ' + i });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Course', items }]));
    const queue = [];
    for (let i = 1; i <= 48; i++) queue.push({ id: 'qitem' + String(i).padStart(6, '0'), title: 'queued ' + i, dur: 600 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const seen = [];
    const iv = setInterval(() => { const t = document.getElementById('vpToast'); if (t && t.textContent && seen.indexOf(t.textContent) < 0) seen.push(t.textContent); }, 100);
    const b = Array.from(document.querySelectorAll('button')).find(x => (x.textContent || '').indexOf('Queue playlist unwatched') >= 0);
    if (!b) { clearInterval(iv); return resolve({ toast: 'button not found', q: -1 }); }
    b.click();
    for (let i = 0; i < 60 && !seen.some(t => /left out/.test(t)); i++) await new Promise(r => setTimeout(r, 150));
    clearInterval(iv);
    let q = -1; try { q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length; } catch (e) {}
    resolve({ toast: seen.join(' | '), q });
  }));
  assert.equal(out.q, 50, 'the queue stops at fifty: ' + out.q);
  assert.match(out.toast, /8 left out - the queue holds 50 videos/, 'the videos that did not fit are named: ' + out.toast.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS queueing a playlist\'s unwatched videos names the ones that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
