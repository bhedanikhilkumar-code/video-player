// Round 16846 (lane w17): with a device file open, the moments card says which video it needs.
// round12911 pins the two states of that sentence - nothing open ("Load a video first.") and a link open with no moments (the
// reason counts the link). The third state is a file from the device: a moment is saved against a saved video, so the card cannot
// take one, and the sentence a person hears must say that instead of asking for a video that is already on screen. Measured on the
// base with /tmp/clip.webm open: Save this moment answers "This needs a saved video, not a file opened from this device.", Add as
// moments answers the same, and every other chip in the card is disabled with "Save a moment first."
//
// The pin carries the promise: the device-file state has its own sentence, it reaches the region a reader hears, and no chip in
// the card claims the video is missing.
// GUARD-BUDGET: 120 s - measured 90 s on this box: one boot pair from the harness, the shared local fixture loaded, two
// presses and one read of the disabled reasons.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.setInputFiles('#lpFile', '/tmp/clip.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1 && v.duration > 5; }, null, { timeout: 30000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    document.querySelectorAll('section.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
  });
  await p.waitForTimeout(500);

  assert.equal(await p.evaluate(() => window.__vpSourceLocal12980 === true), true, 'premise: the open file is the device source');
  assert.equal(await p.evaluate(() => { const b = document.getElementById('markAddBtn'); return !!(b && b.offsetParent); }), true,
    'premise: Save this moment is on screen with a device file open');

  const said = await p.evaluate(async () => {
    window.__w17said = [];
    const seen = new Map();
    new MutationObserver((ms) => {
      for (const m of ms) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!t) continue;
        let e = t;
        while (e && e !== document.body && !(e.getAttribute && (e.getAttribute('aria-live') !== null || e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert'))) e = e.parentElement;
        if (!e || e === document.body || e.getAttribute('aria-live') === 'off') continue;
        const txt = (e.textContent || '').trim();
        if (!txt || seen.get(e) === txt) continue;
        seen.set(e, txt);
        window.__w17said.push(txt.slice(0, 90));
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    document.getElementById('markAddBtn').click();
    await new Promise((r) => setTimeout(r, 700));
    return window.__w17said.slice();
  });
  assert.equal(said.some((s) => /needs a saved video, not a file opened from this device/.test(s)), true,
    'Save this moment names the device file, it said ' + JSON.stringify(said));
  assert.equal(said.some((s) => /^Load a video first/.test(s)), false,
    'it does not ask for a video that is already on screen, it said ' + JSON.stringify(said));

  const chips = await p.evaluate(() => ['markNextBtn', 'markCopyBtn', 'markClearBtn', 'markNoteBtn339', 'markChapBtn', 'markLinkBtn299'].map((id) => {
    const b = document.getElementById(id);
    if (!b) return { id, missing: true };
    const why = b.getAttribute('aria-describedby');
    return { id, disabled: !!b.disabled, why: why ? ((document.getElementById(why) || {}).textContent || '').trim() : '' };
  }));
  const wrong = chips.filter((c) => c.missing || !c.disabled || c.why !== 'Save a moment first.');
  assert.deepEqual(wrong, [], 'every other chip in the card is disabled and says a moment is needed first, they said ' + JSON.stringify(chips));
});
