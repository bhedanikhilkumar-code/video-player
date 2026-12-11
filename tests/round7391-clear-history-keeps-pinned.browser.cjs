// Clear history wiped a pinned (kept) row too, while Clear this day, Remove older and Remove quick opens all leave
// one alone and say so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'clr00000001', title: 'Kept row', ts: Date.now() - 864e5, t: 600, keep320: true },
        { id: 'clr00000002', title: 'Plain row', ts: Date.now() - 1728e5, t: 600 }
      ]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('clearHistBtn');
    if (!btn) return { why: 'no clear history chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    const hist = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || [];
    return { ids: hist.map(x => x.id) };
  });
  assert.ok(!out.why, out.why);
  assert.deepEqual(out.ids, ['clr00000001'], 'only the pinned row is left: ' + JSON.stringify(out.ids));
  assert.deepEqual(errors, []);
  console.log('PASS Clear history keeps a pinned row and clears the rest');
}).catch(e => { console.error(e); process.exitCode = 1; });
