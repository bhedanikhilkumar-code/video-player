// GUARD-BUDGET: 150 s - it boots the page once, picks two videos in pick mode and presses Done, reading every live region.
// Run: node tests/round16484-done-leaves-pick-mode-and-says-so.browser.cjs
// Round 16484 (w16): there are three ways out of pick mode - the chip, Escape and the bar's Done button. The chip says
// "Pick many: off" and Escape says the same line; Done said nothing. Measured at 390x844 on the base: two videos picked,
// Done pressed, aria-pressed turned false and the bar disappeared with every live region silent.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // the toast's live region is built when it first speaks, so a reader that only watched the regions present at
  // attach time would miss it - this polls every region on the page instead, including ones added later
  const listen = () => p.evaluate(() => {
    window.__heard = [];
    if (window.__pollW) clearInterval(window.__pollW);
    const snap = () => {
      document.querySelectorAll('[aria-live],[role="status"],[role="alert"]').forEach((e) => {
        const live = (e.getAttribute('aria-live') || '').toLowerCase();
        const role = (e.getAttribute('role') || '').toLowerCase();
        if (!(live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off'))) return;
        const r = e.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return;
        const t = (e.textContent || '').trim().replace(/\s+/g, ' ');
        if (t) window.__heard.push(t);
      });
    };
    snap();
    window.__pollW = setInterval(snap, 100);
  });
  const heard = () => p.evaluate(() => Array.from(new Set(window.__heard)));
  const state = () => p.evaluate(() => {
    const b = document.getElementById('qPickBtn');
    const bar = document.getElementById('qPickBar');
    const r = bar ? bar.getBoundingClientRect() : null;
    return { pressed: b && b.getAttribute('aria-pressed'), barDrawn: !!(r && r.width > 0 && r.height > 0) };
  });

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const mk = (t, id) => ({ id, title: t, ts: Date.now() });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('Alpha', 'aaaaaaaaaa1'), mk('Bravo', 'aaaaaaaaaa2'), mk('Charlie', 'aaaaaaaaaa3')], favs: [], later: [], hist: [],
    }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.locator('#qPickBtn').click();
  await p.waitForFunction(() => {
    const bar = document.getElementById('qPickBar');
    const r = bar ? bar.getBoundingClientRect() : null;
    return !!(r && r.width > 0 && r.height > 0);
  }, null, { timeout: 8000 });
  await p.locator('.q-pick-box').nth(0).click();
  await p.waitForTimeout(600);
  await p.locator('.q-pick-box').nth(1).click();
  await p.waitForTimeout(600);

  await listen();
  await p.locator('#qPickDoneBtn').click();
  await p.waitForFunction(() => {
    const b = document.getElementById('qPickBtn');
    return b && b.getAttribute('aria-pressed') === 'false';
  }, null, { timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => (window.__heard || []).some((t) => /Pick many:\s*off/i.test(t)), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(400);

  const st = await state();
  assert.equal(st.pressed, 'false', 'Done leaves pick mode: the chip really turned off, got ' + JSON.stringify(st));
  assert.equal(st.barDrawn, false, 'and the pick bar is gone with it, got ' + JSON.stringify(st));
  const lines = await heard();
  const off = lines.filter((t) => /Pick many:\s*off/i.test(t));
  assert.equal(off.length, 1, 'leaving pick mode with Done says so once, heard ' + JSON.stringify(lines));

  console.log('PASS round16484: Done leaves pick mode and says "Pick many: off", once');
});
