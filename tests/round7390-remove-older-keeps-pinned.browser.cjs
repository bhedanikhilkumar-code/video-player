// "Remove older than N days" deleted a pinned (kept) history row too, while Clear this day, the history cap and
// Remove quick opens all leave one alone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const old = Date.now() - 60 * 864e5;
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'old00000001', title: 'Old pinned', ts: old, t: 600, keep320: true },
        { id: 'old00000002', title: 'Old plain', ts: old + 1000, t: 600 },
        { id: 'new00000001', title: 'Recent row', ts: Date.now() - 864e5, t: 300 }
      ]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const sel = document.getElementById('histKeepSel');
    const btn = document.getElementById('histKeepBtn');
    if (!sel || !btn) return { why: 'no remove-older chips' };
    sel.value = '30';
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    const hist = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || [];
    return { ids: hist.map(x => x.id), toast: (document.querySelector('.toast') || {}).textContent || '' };
  });
  assert.ok(!out.why, out.why);
  assert.ok(out.ids.indexOf('old00000001') >= 0, 'the pinned old row survived: ' + JSON.stringify(out.ids));
  assert.ok(out.ids.indexOf('old00000002') < 0, 'the plain old row went: ' + JSON.stringify(out.ids));
  assert.ok(out.ids.indexOf('new00000001') >= 0, 'the recent row stayed: ' + JSON.stringify(out.ids));
  assert.deepEqual(errors, []);
  console.log('PASS Remove older than N days keeps a pinned history row');
}).catch(e => { console.error(e); process.exitCode = 1; });
