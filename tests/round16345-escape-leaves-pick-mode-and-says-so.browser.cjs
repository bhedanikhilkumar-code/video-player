// GUARD-BUDGET: 150 s - it boots the page once, turns pick mode on with the chip, leaves it with Escape, and reads every live region.
// Run: node tests/round16345-escape-leaves-pick-mode-and-says-so.browser.cjs
// Round 16345 (w16): Escape did not leave pick mode at all. Measured at 390x844 on the base: with "Pick many" on (aria-pressed
// "true", the pick bar drawn), pressing Escape left aria-pressed "true", the bar still drawn, and every live region silent -
// so a keyboard user who pressed Escape to leave the bar stayed in pick mode and heard nothing about it. The chip says
// "Pick many: on|off" when it is clicked, and Escape is the other way out of the same mode, so it says the same line.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const listen = () => p.evaluate(() => {
    window.__heard = [];
    if (window.__moW) window.__moW.disconnect();
    window.__moW = new MutationObserver((ms) => {
      ms.forEach((m) => {
        const host = (m.target.nodeType === 3 ? m.target.parentElement : m.target);
        if (!host) return;
        const root = host.closest('[aria-live],[role="status"],[role="alert"]');
        if (!root) return;
        const live = (root.getAttribute('aria-live') || '').toLowerCase();
        const role = (root.getAttribute('role') || '').toLowerCase();
        if (!(live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off'))) return;
        const r = root.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return;
        const t = (root.textContent || '').trim().replace(/\s+/g, ' ');
        if (t) window.__heard.push(t);
      });
    });
    Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).forEach((e) => window.__moW.observe(e, { childList: true, subtree: true, characterData: true }));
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
      queue: [mk('Alpha', 'aaaaaaaaaa1'), mk('Bravo', 'aaaaaaaaaa2')], favs: [], later: [], hist: [],
    }));
  });
  await boot();
  await p.waitForTimeout(1400);

  // pick mode on, through the chip, and wait for the page to say it
  await p.locator('#qPickBtn').click();
  await p.waitForFunction(() => {
    const b = document.getElementById('qPickBtn');
    const bar = document.getElementById('qPickBar');
    const r = bar ? bar.getBoundingClientRect() : null;
    return b && b.getAttribute('aria-pressed') === 'true' && r && r.width > 0 && r.height > 0;
  }, null, { timeout: 8000 });

  await listen();
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => {
    const b = document.getElementById('qPickBtn');
    return b && b.getAttribute('aria-pressed') === 'false';
  }, null, { timeout: 8000 }).catch(() => {});
  // the announcement can land a beat after the repaint, so wait for it instead of a fixed sleep
  await p.waitForFunction(() => (window.__heard || []).some((t) => /Pick many:\s*off/i.test(t)), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(400);

  const st = await state();
  assert.equal(st.pressed, 'false', 'Escape leaves pick mode: the chip really turned off, got ' + JSON.stringify(st));
  assert.equal(st.barDrawn, false, 'and the pick bar is gone with it, got ' + JSON.stringify(st));
  const lines = await heard();
  const off = lines.filter((t) => /Pick many:\s*off/i.test(t));
  assert.equal(off.length, 1, 'leaving pick mode with Escape says so once, heard ' + JSON.stringify(lines));

  // and Escape when pick mode is already off says nothing about pick mode
  await listen();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1200);
  const quiet = await heard();
  assert.equal(quiet.filter((t) => /Pick many/i.test(t)).length, 0,
    'Escape with pick mode off says nothing about it, heard ' + JSON.stringify(quiet));

  console.log('PASS round16345: Escape leaves pick mode and says "Pick many: off", once');
});
