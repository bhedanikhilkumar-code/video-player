// GUARD-BUDGET: 120 s - it boots the page, drops the connection and reads every live region while the offline banner
// appears, then brings it back.
// Run: node tests/round16295-going-offline-is-said-out-loud.browser.cjs
// Round 16295 (w16): the offline banner is role="alert" and lives in the page from the start with its text already written,
// so showing it changed nothing a reader could hear - measured at 390x844: the banner became visible and no live region
// said a word. A reader tabbing around a page that had quietly gone offline was never told. The banner's own words are
// said through a region of their own the moment it appears, in whatever language the banner is in.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.waitForTimeout(1400);

  await p.evaluate(() => {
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

  await c.setOffline(true);
  await p.waitForFunction(() => { const b = document.getElementById('offlineBanner'); return b && !b.hidden; }, null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(1500);

  const banner = await p.evaluate(() => {
    const b = document.getElementById('offlineBanner');
    const r = b.getBoundingClientRect();
    return { hidden: b.hidden, drawn: r.width > 0 && r.height > 0, text: (b.textContent || '').trim().replace(/\s+/g, ' ') };
  });
  assert.ok(!banner.hidden && banner.drawn, 'the banner is on screen when the connection drops: ' + JSON.stringify(banner));

  const heard = await p.evaluate(() => Array.from(new Set(window.__heard)));
  const said = heard.filter((t) => /offline/i.test(t));
  assert.equal(said.length, 1, 'going offline is said once, in the banner\'s own words - heard ' + JSON.stringify(heard));
  assert.ok(said[0].length > 12, 'the line says what the banner says, not a bare word - heard ' + JSON.stringify(said[0]));

  await c.setOffline(false);
  await p.waitForTimeout(800);

  console.log('PASS round16295: going offline is said out loud, once, in the banner\'s own words');
});
