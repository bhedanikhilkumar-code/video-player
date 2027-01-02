// "Queue this day" on a history day heading lumped videos kept out by the 50-video queue cap into a bare
// "1 skipped", so a full queue looked like a duplicate.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const q = [];
    for (let i = 1; i <= 48; i++) q.push({ id: 'qhd' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const hist = [];
    for (let i = 1; i <= 3; i++) hist.push({ id: 'qhh' + String(i).padStart(8, '0'), title: 'Watched ' + i, ts: Date.now() - i * 60000, t: 0, dur: 0, done: true });
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: q, hist, favs: [], later: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const chip = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '').startsWith('Queue this day:'));
    if (!chip) return { why: 'no Queue this day chip' };
    chip.click();
    await new Promise(r => setTimeout(r, 500));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue, 50, 'the queue filled up to its cap: ' + out.queue);
  assert.match(out.toast, /2 videos added to queue/, 'the note still says what landed: ' + out.toast);
  assert.match(out.toast, /1 left out - the queue holds 50 videos\./, 'and names what the cap kept out instead of calling it skipped: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Queue this day names what the queue cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
