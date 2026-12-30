// "Remove quick opens" deleted pinned history rows too, while every other history clean-up (Clear this day) refuses
// to touch a pinned row. The pinned quick open is kept now and the toast says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), hist = [
      { id: 'quick000001', title: 'Pinned open', ts: now - 2000, t: 10, dur: 600, keep320: true },
      { id: 'quick000002', title: 'Plain open', ts: now - 1000, t: 5, dur: 600 }
    ];
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const toasts = [];
    document.getElementById('histQuickBtn').click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast');
      if (t && t.textContent) toasts.push(t.textContent);
    }
    const ids = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map(x => x.id);
    return { toasts, ids };
  });
  assert.ok(out.ids.indexOf('quick000001') >= 0, 'the pinned quick open stays: ' + JSON.stringify(out.ids));
  assert.ok(out.ids.indexOf('quick000002') < 0, 'the unpinned quick open is removed: ' + JSON.stringify(out.ids));
  assert.ok(out.toasts.some(t => /(pinned videos were kept|pinned video was kept)/.test(t)), 'the kept pinned row is named: ' + JSON.stringify(out.toasts));
  assert.deepEqual(errors, []);
  console.log('PASS removing quick opens keeps pinned history rows and says so');
}).catch(e => { console.error(e); process.exitCode = 1; });
