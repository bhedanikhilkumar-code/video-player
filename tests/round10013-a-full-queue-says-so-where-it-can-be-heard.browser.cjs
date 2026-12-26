// Round 10013: the queue-full answers, on the path a person actually meets.
//
// "1 left out - the queue holds 50 videos." and "The queue is full at 50 videos." are the answers to pasting a link or
// pressing "add all" into a queue that already holds fifty. 10011 showed the lines that carry them are live; this drives
// the path, because a live region nobody writes on the real path is a claim rather than an answer.
//
// The drive that nearly produced a false finding: with the paste box empty, "+ Add to queue" leaves the queue at 50 and
// writes "No valid YouTube link found to add..." into #linkError - a line this guard was not watching, so the first run
// read the silence as "the app said nothing". The refusal was there; the instrument was pointed at the wrong line. The
// guard now watches every write during the drive and asks of each queue-full sentence whether its line is live.
const assert = require('node:assert/strict');

const FULL = /(left out - the queue holds 50|queue is full at 50)/i;

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 50; i++) rows.push({ id: 'q' + String(i).padStart(10, 'A'), title: 'Queued ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: rows, later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    window.__q10013 = [];
    const liveOf = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e) {
        if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e;
        e = e.parentElement;
      }
      return null;
    };
    const seen = {};
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const el = node.nodeType === 1 ? node : node.parentElement;
        if (!el) continue;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!/(left out - the queue holds 50|queue is full at 50)/i.test(text) || seen.t === text) continue;
        seen.t = text;
        const live = liveOf(el);
        window.__q10013.push({ text: text.slice(0, 80), id: el.id || el.tagName.toLowerCase(), live: live ? (live.id || live.tagName.toLowerCase()) + ':' + (live.getAttribute('aria-live') || live.getAttribute('role')) : null });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });

  const seeded = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1')) || {}).queue.length);
  assert.equal(seeded, 50, 'the queue is full before the drive (' + seeded + ')');

  // the real path: a valid link pasted into the box, then "+ Add to queue"
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.evaluate(() => document.getElementById('queueBtn').click());
  // Round 14756 (w12): this slept 1200 ms and then read the answer. It waits for the answer now, which is the thing it
  // needs and cannot be late on a loaded box.
  await p.waitForFunction(() => (window.__q10013 || []).length > 0, null, { timeout: 15000 });

  const shown = await p.evaluate(() => window.__q10013);
  assert.ok(shown.length > 0, 'the queue-full answer was shown (' + JSON.stringify(shown) + ')');
  const invisible = shown.filter((s) => !s.live);
  assert.deepEqual(invisible, [], 'the queue-full answer is inside a live region (' + JSON.stringify(invisible) + ')');

  const after = await p.evaluate(() => ({ n: (JSON.parse(localStorage.getItem('vp-library.v1')) || {}).queue.length, has: ((JSON.parse(localStorage.getItem('vp-library.v1')) || {}).queue || []).some((r) => r.id === 'dQw4w9WgXcQ') }));
  assert.equal(after.n, 50, 'the queue stayed at fifty (' + JSON.stringify(after) + ')');
  assert.equal(after.has, false, 'the video was not quietly added (' + JSON.stringify(after) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS queue full: ' + JSON.stringify(shown.map((s) => s.id + ' via ' + s.live + ' :: ' + s.text)));
}).catch((e) => { console.error(e); process.exitCode = 1; });
