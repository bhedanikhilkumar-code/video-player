// Round 17371 (w11): a device file that reaches its end with nothing following says that it ended.
//
// Measured on the base: the twenty-second webm played to 0:20 / 0:20 with no next file and an empty queue, and nothing was
// said anywhere - the queue line still read "Shuffle off. Repeat queue off. Auto-next on.", no toast, the sleep label "Off",
// and the player's own line still read "Now playing: w30-two-seconds.webm" while nothing was playing. A saved video always
// says when its playback ran out ("Queue finished. Tap a video to play again."); a file that stops left the person to infer it.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const CLIP = path.join(__dirname, 'fixtures', 'w30-two-seconds.webm');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const said = () => p.evaluate(() => {
    const t = (id) => ((document.getElementById(id) || {}).textContent || '').replace(/\s+/g, ' ').trim();
    return { line: (t('queueModeMsg') + ' ' + t('vpToast')).replace(/\s+/g, ' ').trim() };
  });
  const runToEnd = async (queue) => {
    await p.evaluate((q) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: [], playlists: [] }));
    }, queue);
    await boot();
    await p.waitForTimeout(1000);
    const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.locator('#lpPickBtn').click()]);
    await chooser.setFiles(CLIP);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !!v && isFinite(v.duration) && v.duration > 0; }, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = Math.max(0, v.duration - 1); v.play().catch(() => {}); });
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v.ended || (v.paused && v.currentTime >= v.duration - 0.05); }, null, { timeout: 20000 });
  };

  // nothing follows: the file says it ended
  await runToEnd([]);
  await p.waitForFunction(() => /This file ended\./.test(((document.getElementById('queueModeMsg') || {}).textContent || '') + ' ' + ((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 });
  const alone = await said();
  assert.match(alone.line, /This file ended\.$/, 'a file that ends with nothing following says just that, got ' + JSON.stringify(alone));

  // and with rows waiting it still names the wait, in the same sentence
  await runToEnd([{ id: 'dQw4w9WgXcQ', title: 'one' }, { id: 'aaaaaaaaaaa', title: 'two' }]);
  await p.waitForFunction(() => /videos? wait in the queue/i.test(((document.getElementById('queueModeMsg') || {}).textContent || '') + ' ' + ((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 });
  const waiting = await said();
  assert.match(waiting.line, /This file ended\. 2 videos wait in the queue\./, 'the wait is still named, got ' + JSON.stringify(waiting));

  assert.deepEqual(errors, []);
  console.log('round17371: a device file that ends says it ended, and names the wait when the queue has rows.');
});
