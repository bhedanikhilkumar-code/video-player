// Round 13836 (w11): a note raised before the note channel exists is held, not dropped.
//
// The app's one message function is window.toast, and it does not exist until about 1.9 s after document start (measured
// 1,939 ms). A caller that raises a note before then gets nothing at all - not a queue, not an error a person sees - which
// is the same shape as an empty catch: the caller believes it told someone. This guard raises a note inside that window
// and asserts it is painted once the channel is up.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const INIT = () => {
  window.__early = { calledAt: null, threw: null, painted: [] };
  const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  let last = '';
  const tick = () => {
    const el = document.getElementById('vpToast');
    if (el) { const x = norm(el.textContent || ''); if (x && x !== last) { last = x; window.__early.painted.push(x); } }
    setTimeout(tick, 50);
  };
  tick();
  // 50 ms is before any bundle has run: the app's own file is parsed for about a second after this point, so a note
  // raised here is exactly the note an early failure path would try to raise.
  setTimeout(() => {
    try {
      window.__early.hadFunction = typeof window.toast === 'function';
      window.__early.calledAt = Math.round(performance.now());
      window.toast('Round 13836 early note', 4000);
    } catch (e) { window.__early.threw = String(e && e.message || e).slice(0, 60); }
  }, 50);
};

(async () => {
  await harness(async ({ p, boot }) => {
    await p.addInitScript(INIT);
    await boot();
    await p.waitForTimeout(6000);
    const r = await p.evaluate(() => window.__early);
    assert.equal(r.threw, null, 'a note raised at 50 ms must not throw: ' + JSON.stringify(r));
    assert.ok(r.painted.some((t) => /Round 13836 early note/.test(t)), 'the early note is painted once the channel exists; painted: ' + JSON.stringify(r.painted));
  });
  console.log('round13836: an early note is held and painted, not dropped');
})().catch((e) => { console.error('round13836 FAIL: ' + (e && e.message)); process.exit(1); });
