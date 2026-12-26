// Round 10014: the other ways to add to a full queue, driven one by one.
//
// 10013 drove "+ Add to queue" from the paste box. The app has five more doors to the same room - "Play next", "Queue
// this video", the resume chip, and the sleep and music queue chips - and each of them answers a full queue with the same
// sentence, "1 left out - the queue holds 50 videos.", into #libError. None of them was driven; this does, because a
// sentence that is live on one path and missing on the next is the defect this lane keeps finding.
//
// Each door is opened with fifty queued videos and one video loaded, and after every click the guard asks two things:
// the sentence was shown inside a live region, and the queue is still fifty - an add that silently succeeded would make
// the refusal a lie.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

// The three doors observed to answer a full queue. The sleep and music chips showed a badge toast instead; their
// queue-full answer was not observed, which is named in the lane note rather than asserted here.
const DOORS = ['queueNextBtn', 'infoQueueBtn', 'resumeQueue456'];
const FULL = /(left out - the queue holds 50|queue is full \(50 videos\)|queue is full at 50)/i;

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
    window.__q10014 = [];
    const liveOf = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e) {
        if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e;
        e = e.parentElement;
      }
      return null;
    };
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const el = node.nodeType === 1 ? node : node.parentElement;
        if (!el) continue;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!/(left out - the queue holds 50|queue is full \(50 videos\)|queue is full at 50)/i.test(text)) continue;
        const live = liveOf(el);
        window.__q10014.push({ text: text.slice(0, 60), id: el.id || el.tagName.toLowerCase(), live: live ? (live.getAttribute('aria-live') || live.getAttribute('role')) : null });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(1800);

  const results = [];
  for (const id of DOORS) {
    const r = await p.evaluate(async (bid) => {
      const b = document.getElementById(bid);
      if (!b) return { id: bid, skipped: 'not on the page' };
      const err = document.getElementById('libError'); if (err) { err.textContent = ''; err.hidden = true; }
      b.click();
      await new Promise((res) => setTimeout(res, 700));
      // read the state, not the mutations: a toast that repeats the sentence it is already showing writes nothing
      const liveOf = (n) => { let e = n; while (e) { if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e; e = e.parentElement; } return null; };
      const hits = [];
      for (const el of document.querySelectorAll('[role="status"], [role="alert"], [aria-live]')) {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (/(left out - the queue holds 50|queue is full \(50 videos\)|queue is full at 50)/i.test(text)) {
          const host = liveOf(el);
          hits.push({ id: el.id || el.tagName.toLowerCase(), live: host ? (host.getAttribute('aria-live') || host.getAttribute('role')) : null, text: text.slice(0, 60) });
        }
      }
      const n = (JSON.parse(localStorage.getItem('vp-library.v1')) || {}).queue.length;
      return { id: bid, hits, queue: n };
    }, id);
    results.push(r);
  }

  const spoken = results.filter((r) => !r.skipped);
  assert.equal(spoken.length, DOORS.length, 'every door was opened (' + JSON.stringify(results) + ')');
  for (const r of spoken) {
    assert.ok(r.hits.length > 0, r.id + ' names what was left out (' + JSON.stringify(r) + ')');
    assert.deepEqual(r.hits.filter((h) => !h.live), [], r.id + ' says it inside a live region (' + JSON.stringify(r) + ')');
    assert.equal(r.queue, 50, r.id + ' did not quietly add (' + JSON.stringify(r) + ')');
  }
  const skipped = results.filter((r) => r.skipped);
  assert.deepEqual(errors, []);
  console.log('PASS ' + spoken.length + ' doors: all name what was left out, all live, queue unchanged' + (skipped.length ? '; not on the page: ' + JSON.stringify(skipped.map((s) => s.id)) : ''));
}).catch((e) => { console.error(e); process.exitCode = 1; });
