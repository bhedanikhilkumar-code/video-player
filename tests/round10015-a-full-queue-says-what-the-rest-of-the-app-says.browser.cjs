// Round 10015: the smart-collections chip said "0 appended. 1 did not fit." into a live region.
//
// 10014 left this door open: with a full queue, the smart-collections "add matches to the queue" chip answers in its own
// line, #smMsg262 (role="status"), so it is not silent - but the sentence it says is "0 appended. 1 did not fit.", which
// counts what did not happen and then counts it again. Every other door into a full queue says the app's own sentence:
// "1 left out - the queue holds 50 videos." A person hearing the first has to work out that zero was added; a person
// hearing the second knows.
//
// The fix says the app's sentence when the queue is what stopped the add, and leaves the existing wording for the case it
// was written for (some appended, some did not fit).
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const APP_SENTENCE = /^1 left out - the queue holds 50 videos\.$/;

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 50; i++) rows.push({ id: 'q' + String(i).padStart(10, 'A'), title: 'Queued ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', title: 'Stub video', ts: Date.now(), done: false }], favs: [], queue: rows, later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
  });
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(1800);

  const out = await p.evaluate(async () => {
    const b = document.getElementById('smQueue262');
    if (!b) return { missing: true };
    const m = document.getElementById('smMsg262');
    if (m) m.textContent = '';
    b.click();
    await new Promise((r) => setTimeout(r, 1000));
    return { text: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : null, role: m ? m.getAttribute('role') : null, live: m ? m.closest('[aria-live], [role="status"], [role="alert"]') === m || !!m.closest('[aria-live]') : false, queue: (JSON.parse(localStorage.getItem('vp-library.v1')) || {}).queue.length };
  });

  assert.equal(out.missing, undefined, 'the smart-collections chip is on the page');
  assert.equal(out.queue, 50, 'the queue is still full after the click (' + JSON.stringify(out) + ')');
  assert.equal(out.role, 'status', 'the line is a live region (' + JSON.stringify(out) + ')');
  assert.match(out.text, APP_SENTENCE, 'it says what the rest of the app says (' + JSON.stringify(out.text) + ')');
  assert.doesNotMatch(out.text, /^0 appended/, 'it does not count what did not happen (' + JSON.stringify(out.text) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS full queue on the smart-collections door: ' + JSON.stringify(out.text));
}).catch((e) => { console.error(e); process.exitCode = 1; });
