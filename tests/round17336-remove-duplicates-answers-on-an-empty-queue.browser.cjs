// Round 17336 (w11): "Remove duplicates" on an empty queue did nothing and said nothing, while the chips beside it answer.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  const hit = await p.evaluate(() => {
    const b = document.getElementById('dedupeQueueBtn');
    if (!b) return 'missing';
    if (b.disabled) return 'disabled';
    b.click(); return 'clicked';
  });
  assert.equal(hit, 'clicked', 'the chip answers a press - got ' + JSON.stringify(hit));
  await p.waitForFunction(() => ((document.getElementById('vpToast') || {}).textContent || '').trim().length > 0, null, { timeout: 8000 });
  const said = await p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
  }));
  assert.match(said.toast, /The queue is already empty\./, 'the chip says why it did nothing - got ' + JSON.stringify(said));
  assert.equal(said.queue, 0, 'an empty queue is still empty, got ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('round17336: remove duplicates says the queue is already empty');
});
