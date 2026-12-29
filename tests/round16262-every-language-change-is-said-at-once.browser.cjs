// GUARD-BUDGET: 120 s - it boots the page once at a phone width and changes the language three times (en, hi, gu), timing
// the line that answers each press.
// Run: node tests/round16262-every-language-change-is-said-at-once.browser.cjs
// Round 16262 (w16): the language line waited for the language pack. Measured on the base at 390x844: the Gujarati switch
// said nothing at all for seconds, and the line turned up after the next switch, naming a language the person had already
// left. The word is known at the press, so it is said at the press: the region is never muted by the repaint and the line
// goes out before the paint starts. The page still follows when the pack lands.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(900);

  const cases = [
    { to: 'hi', name: 'हिन्दी' },
    { to: 'gu', name: 'ગુજરાતી' },
    { to: 'en', name: 'English' },
  ];
  for (const c of cases) {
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
          const t = (root.textContent || '').trim().replace(/\s+/g, ' ');
          if (t) window.__heard.push({ ms: Date.now() - window.__t0, t });
        });
      });
      Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).forEach((e) => window.__moW.observe(e, { childList: true, subtree: true, characterData: true }));
      window.__t0 = Date.now();
    });
    await p.locator('#langBtn').click();
    // the answer has 2.5 s; waiting on the line itself rather than a stopwatch keeps this honest on a loaded box
    await p.waitForFunction(() => (window.__heard || []).some((h) => /भाषा|ભાષા|Language/.test(h.t)), null, { timeout: 2500 }).catch(() => {});
    await p.waitForTimeout(300);
    const heard = await p.evaluate(() => window.__heard.filter((h) => /भाषा|ભાષા|Language/.test(h.t)));
    assert.equal(heard.length, 1, 'switching to ' + c.to + ' says the language once, heard ' + JSON.stringify(heard));
    assert.ok(heard[0].t.includes(c.name), 'the line names the language switched to (' + c.name + '), heard ' + JSON.stringify(heard[0].t));
    assert.ok(heard[0].ms <= 2500, 'and it is said within 2.5 s of the press, not after the pack lands - switching to ' + c.to + ' heard it at ' + heard[0].ms + ' ms');
    const lang = await p.evaluate(() => document.documentElement.lang || '');
    assert.ok(lang.startsWith(c.to), 'the page really switched to ' + c.to + ', documentElement.lang=' + JSON.stringify(lang));
  }

  console.log('PASS round16262: every language change (en, hi, gu) says the language once, within 2.5 s, and names it');
});
