// GUARD-BUDGET: 120 s - it boots the page once and turns the pick chip on and off, reading every live region.
// Run: node tests/round16341-the-pick-chip-says-when-it-is-on.browser.cjs
// Round 16341 (w16): the "Pick many" chip never says its own state. Measured at 390x844 on the base: turning it on showed
// the pick bar and said only "Tap videos to pick them." - a hint about what to do next, not which way the chip went - and
// turning it off said nothing at all. Its three neighbours on the same row ("Skip watched", "Remove played", "Watch later
// feed") each say their state, so a reader moving along that row heard three of four chips and had to guess at the fourth.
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

  for (const [turn, want] of [[1, 'on'], [0, 'off']]) {
    await listen();
    await p.locator('#qPickBtn').click();
    await p.waitForTimeout(1400);
    const pressed = await p.evaluate(() => document.getElementById('qPickBtn').getAttribute('aria-pressed'));
    assert.equal(pressed, want === 'on' ? 'true' : 'false', 'the chip really turned ' + want);
    const lines = await heard();
    const line = lines.filter((t) => /Pick many:\s*(on|off)/i.test(t));
    assert.equal(line.length, 1, 'turning pick mode ' + want + ' says so once, heard ' + JSON.stringify(lines));
    assert.ok(new RegExp(want, 'i').test(line[0]), 'and it says which way the chip went (' + want + '), heard ' + JSON.stringify(line[0]));
  }

  // and the pick bar really was on screen while it was on: the chip's words match what the page did
  await p.locator('#qPickBtn').click();
  await p.waitForTimeout(900);
  const bar = await p.evaluate(() => { const b = document.getElementById('qPickBar'); const r = b.getBoundingClientRect(); return { hidden: b.hidden, drawn: r.width > 0 && r.height > 0 }; });
  assert.ok(!bar.hidden && bar.drawn, 'turning pick mode on shows the pick bar: ' + JSON.stringify(bar));

  console.log('PASS round16341: the pick chip says when it is on and when it is off, once each');
});
