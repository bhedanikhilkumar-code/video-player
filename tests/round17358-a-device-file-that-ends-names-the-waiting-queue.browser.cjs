// Round 17358 (w11): a device file that reaches its end says so when the video queue has rows waiting.
//
// Measured on the base with the twenty-second webm and a two-row queue: the file played to 0:20 / 0:20 and then nothing was
// said at all - no up-next bar, no toast, no queue line, no advance - while the app already speaks in the neighbouring cases
// ("This is the last file in the list." for a file list that runs out). A person watching a file with a queue loaded cannot
// tell whether the queue is still coming or whether the player has simply stopped.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const CLIP = path.join(__dirname, 'fixtures', 'w30-two-seconds.webm');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const said = () => p.evaluate(() => {
    const t = (id) => ((document.getElementById(id) || {}).textContent || '').replace(/\s+/g, ' ').trim();
    return { line: (t('queueModeMsg') + ' ' + t('vpToast')).replace(/\s+/g, ' ').trim(),
      rows: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length };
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
  const QUEUE = [{ id: 'dQw4w9WgXcQ', title: 'one' }, { id: 'aaaaaaaaaaa', title: 'two' }];
  await runToEnd(QUEUE);
  await p.waitForFunction(() => {
    const t = (id) => ((document.getElementById(id) || {}).textContent || '');
    return /videos? wait in the queue/i.test(t('queueModeMsg') + ' ' + t('vpToast'));
  }, null, { timeout: 8000 });
  const withQueue = await said();
  assert.match(withQueue.line, /This file ended\. 2 videos wait in the queue\./, 'the end names the wait, got ' + JSON.stringify(withQueue));
  assert.equal(withQueue.rows, 2, 'the queue is untouched by the file ending, got ' + JSON.stringify(withQueue));

  // and a file that ends with nothing waiting stays quiet about a queue
  await runToEnd([]);
  await p.waitForTimeout(1500);
  const alone = await said();
  assert.doesNotMatch(alone.line, /wait in the queue/i, 'a file alone in the player does not talk about a queue, got ' + JSON.stringify(alone));

  assert.deepEqual(errors, []);
  console.log('round17358: a device file that ends names the videos waiting in the queue, and stays quiet when none are.');
});
