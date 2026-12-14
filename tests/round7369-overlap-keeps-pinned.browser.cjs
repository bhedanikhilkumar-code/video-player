// "Also in Favourites: N - remove from Watch later" counted and removed pinned Watch later rows too, while Tidy
// never lists a pinned row ("Pinned videos are never listed"). Pinned rows stay now and the toast says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), later = [], favs = [];
    [{ id: 'over0000001', title: 'Pinned overlap', pin: true }, { id: 'over0000002', title: 'Plain overlap' }].forEach((x, i) => {
      later.push({ id: x.id, title: x.title, ts: now - i * 1000, pin: x.pin === true });
      favs.push({ id: x.id, title: x.title });
    });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later, hist: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('laterOverlapBtn');
    const label = btn ? btn.textContent : 'no button';
    const toasts = [];
    if (btn) btn.click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast');
      if (t && t.textContent) toasts.push(t.textContent);
    }
    const ids = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map(x => x.id);
    return { label, toasts, ids };
  });
  assert.match(out.label, /Also in Favourites: 1 /, 'the count leaves the pinned row out: ' + JSON.stringify(out.label));
  assert.ok(out.ids.indexOf('over0000001') >= 0, 'the pinned row stays: ' + JSON.stringify(out.ids));
  assert.ok(out.ids.indexOf('over0000002') < 0, 'the unpinned row is removed: ' + JSON.stringify(out.ids));
  assert.ok(out.toasts.some(t => /(pinned videos were kept|pinned video was kept)/.test(t)), 'the kept pinned row is named: ' + JSON.stringify(out.toasts));
  assert.deepEqual(errors, []);
  console.log('PASS removing Watch later rows that are also favourites keeps the pinned ones');
}).catch(e => { console.error(e); process.exitCode = 1; });
