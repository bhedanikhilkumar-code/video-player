// History keeps only the newest 20 videos by default, so Mark all watched on a longer playlist had half its batch
// trimmed away by the cap while the toast still counted every video as marked.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const items = [];
    for (let i = 1; i <= 30; i++) items.push({ id: 'awp' + String(i).padStart(8, '0'), title: 'Lesson ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix7408', items }]));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '') === '\u2714 All watched: Mix7408');
    if (!btn) return { why: 'no All watched chip for the playlist' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', hist: lib.hist || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.hist.length, 20, 'history kept its cap: ' + out.hist.length);
  assert.match(out.toast, /20\/30/, 'the note counts what actually stuck: ' + out.toast);
  assert.match(out.toast, /10 could not be marked/, 'the note names the videos the cap kept out: ' + out.toast);
  assert.match(out.toast, /newest 20/, 'and why: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Mark all watched names the videos the history cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
