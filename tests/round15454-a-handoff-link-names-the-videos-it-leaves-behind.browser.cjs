// The "Continue on another device" chip carries the next 20 queued videos in the link, but its sentence promised
// "your upcoming queue" whatever fitted - with 30 queued, ten never travel and nothing said so. Round 15454.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
  const seed = (n) => { const q = []; for (let i = 1; i <= n; i++) q.push({ id: 'hoq' + String(i).padStart(8, '0'), title: 'Q' + i }); return q; };

  await p.addInitScript((queue) => {
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    } catch (e) {}
  }, seed(30));
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    window.__copied = '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      const w = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = (t) => { window.__copied = String(t); return w(t); };
    }
  });
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    if (i) { i.value = 'https://youtu.be/dQw4w9WgXcQ'; const b = document.getElementById('loadBtn'); if (b) b.click(); }
  });
  await p.waitForTimeout(2500);
  const clicked = await p.evaluate(() => { const b = document.getElementById('handoffBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the handoff chip is there');
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => {
    const link = window.__copied || '';
    let carried = 0;
    try {
      const qp = new URL(link).searchParams.get('q');
      if (qp) { const j = JSON.parse(decodeURIComponent(escape(atob(qp.replace(/-/g, '+').replace(/_/g, '/'))))); carried = (j.v || []).length; }
    } catch (e) {}
    return { carried, msg: ((document.getElementById('shareMsg') || {}).textContent || '').trim() };
  });
  assert.equal(out.carried, 20, 'the link carries 20 of the 30 queued: ' + out.carried);
  assert.match(out.msg, /next 20/, 'the line names how many travel: ' + out.msg);
  assert.match(out.msg, /10 stay on this device/, 'and how many stay: ' + out.msg);
  assert.doesNotMatch(out.msg, /offers your upcoming queue/, 'and no longer promises the whole queue: ' + out.msg);

  // a queue that fits in the link keeps the plain sentence
  await p.addInitScript((queue) => {
    try { localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] })); } catch (e) {}
  }, seed(5));
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    window.__copied = '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      const w = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = (t) => { window.__copied = String(t); return w(t); };
    }
  });
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    if (i) { i.value = 'https://youtu.be/dQw4w9WgXcQ'; const b = document.getElementById('loadBtn'); if (b) b.click(); }
  });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.getElementById('handoffBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const small = await p.evaluate(() => ((document.getElementById('shareMsg') || {}).textContent || '').trim());
  assert.doesNotMatch(small, /stay on this device/, 'a queue that fits says nothing about staying: ' + small);

  assert.deepEqual(errors, []);
  console.log('PASS a handoff link names the videos it leaves behind');
}).catch(e => { console.error(e); process.exitCode = 1; });
