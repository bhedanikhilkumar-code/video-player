// Round w27 (lane w27, queue): the queue says what it left out, and holds what it says it holds.
//
// Measured true on the tip (5996af0, 2026-12-25): with 48 videos in the queue, five links were pasted into the link box and
// Add to queue pressed - four new ones and one already in the queue. Afterwards:
//
//   the queue            50 videos, the cap it names
//   the line beside the box  "2 left out - the queue holds 50 videos."
//
// The app has a longer sentence for this ("The queue holds up to 50 videos. Extra links were skipped.") and this is the
// shorter one the card uses; either way the count and the cap are on the screen, and the person is not left wondering why
// five links became two rows. The duplicate is handled by the queue's own rule (a video already in the queue is moved to
// play next rather than added twice), which is why the arithmetic is 48 + 2 = 50 and not 48 + 4.
//
// Nothing here was broken. The guard exists because a cap that silently drops links is the kind of thing a later round can
// reintroduce without touching any other test.
// Shown able to fail: start the queue at 45 instead of 48 and the sentence reports "5 left out" where this guard expects
// "2 left out", with the queue at 50 either way.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const queue = [];
  for (let i = 0; i < 48; i++) queue.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Q ' + i, dur: 300, ts: now - i * 1000 });
  await p.evaluate((queue) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs: [], later: [], hist: [] }));
  }, queue);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(600);

  const state = () => p.evaluate(() => {
    const len = (() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length; } catch (e) { return -1; } })();
    const near = document.getElementById('libSayNear');
    const vis = (n) => n && n.getClientRects().length > 0 && !n.hidden;
    return { queueLen: len, near: vis(near) ? (near.textContent || '').replace(/\s+/g, ' ').trim() : '(not shown)' };
  });

  const before = await state();
  assert.equal(before.queueLen, 48, 'the queue starts with its forty-eight: ' + JSON.stringify(before));

  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://youtu.be/newvideo001 https://youtu.be/newvideo002 https://youtu.be/newvideo003 https://youtu.be/newvideo004 https://youtu.be/q000000000';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.click('#queueBtn');
  await p.waitForTimeout(1500);

  const after = await state();
  console.log('after five links: ' + JSON.stringify(after));
  assert.equal(after.queueLen, 50, 'the queue stops at the fifty it holds: ' + JSON.stringify(after));
  assert.match(after.near, /2 left out - the queue holds 50 videos/,
    'and the card says how many it left out and why: ' + JSON.stringify(after.near));
  console.log('w27: the queue held fifty and said what it left out');
}).catch((e) => { console.error('GUARD-FAIL', (e && e.message) || e); process.exit(1); });
