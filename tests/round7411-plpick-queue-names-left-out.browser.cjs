// Queue picked in the playlists panel stopped at the 50-video queue cap and still said "Added to the queue (2)",
// with no word that the other picked videos never landed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const q = [];
    for (let i = 1; i <= 48; i++) q.push({ id: 'qfl' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const items = [];
    for (let i = 1; i <= 4; i++) items.push({ id: 'qpk' + String(i).padStart(8, '0'), title: 'Picked ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: q, hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'QP7411', items }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ plMany333: true }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const chip = document.querySelector('.pl-item .plv-chip');
    if (chip) { chip.click(); await new Promise(r => setTimeout(r, 300)); }
    const all = document.getElementById('plManyAll333');
    const qbtn = document.getElementById('plManyQueue333');
    if (!all || !qbtn) return { why: 'no playlist pick bar' };
    all.click();
    await new Promise(r => setTimeout(r, 200));
    const picked = (document.getElementById('plManyCount333') || {}).textContent || '';
    qbtn.click();
    await new Promise(r => setTimeout(r, 500));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { picked, toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
  });
  assert.ok(!out.why, out.why);
  assert.match(out.picked, /4 picked/, 'all four videos were picked: ' + out.picked);
  assert.equal(out.queue, 50, 'the queue filled up to its cap: ' + out.queue);
  assert.match(out.toast, /Added to the queue \(2\)/, 'the note still says what landed: ' + out.toast);
  assert.match(out.toast, /2 left out - the queue holds 50 videos\./, 'and names the videos the cap kept out: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Queue picked names the videos the 50-video queue cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
