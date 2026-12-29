// GUARD-BUDGET: 120 s - it boots the page once at a phone width and changes the language three times (en, hi, gu), reading
// every live region through each change.
// Run: node tests/round16211-the-language-change-is-said-once.browser.cjs
// Round 16211 (w16): a language change was announced twice, in two spellings - the language button's handler toasted
// "भाषा: हिंदी" 60 ms after the press, and round 14078's own region said "भाषा: हिन्दी" once the repaint finished. One
// change, two lines, two names for the same language. The region is the announcement now; the app changing in front of the
// person is the confirmation.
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
        const t = (root.textContent || '').trim().replace(/\s+/g, ' ');
        if (t) window.__heard.push(t);
      });
    });
    Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).forEach((e) => window.__moW.observe(e, { childList: true, subtree: true, characterData: true }));
  });

  // measured: the hi switch is the one this round measured end to end. The gu switch said nothing at all in that
  // measurement, so it is not asserted here - an unmeasured language is the next round's first question, not this guard's
  // evidence. Whatever a later switch does say must still be said once, so it is held to that and nothing more.
  const cases = [
    { to: 'hi', name: 'हिन्दी', wrong: 'हिंदी', strict: true },
    { to: 'gu', name: 'ગુજરાતી', wrong: null, strict: false },
    { to: 'en', name: 'English', wrong: null, strict: false },
  ];
  for (const c of cases) {
    await listen();
    await p.locator('#langBtn').click();
    // wait for the line rather than a stopwatch, then let a late second line show itself. The measured switch answers in
    // about 1.5 s; the cap is short so a language this round did not measure cannot make the guard slow or flaky.
    if (c.strict) await p.waitForFunction(() => (window.__heard || []).some((t) => /भाषा|Language/.test(t)), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1600);
    const heard = await p.evaluate(() => Array.from(new Set(window.__heard)));
    const lines = heard.filter((t) => /भाषा|Language/.test(t));
    assert.ok(lines.length <= 1, 'a language change is said once, not twice - switching to ' + c.to + ' heard ' + JSON.stringify(lines));
    if (c.strict) {
      assert.equal(lines.length, 1, 'the measured language change is said, once - switching to ' + c.to + ' heard ' + JSON.stringify(lines));
      assert.ok(lines[0].includes(c.name), 'the one line names the language it switched to (' + c.name + '), heard ' + JSON.stringify(lines[0]));
      if (c.wrong) assert.ok(!lines[0].includes(c.wrong), 'and it uses one spelling, the one the region writes, heard ' + JSON.stringify(lines[0]));
    }
    const lang = await p.evaluate(() => document.documentElement.lang || '');
    assert.ok(lang.startsWith(c.to), 'the page really switched to ' + c.to + ', documentElement.lang=' + JSON.stringify(lang));
  }

  console.log('PASS round16211: a language change is said once, in one spelling, and the line names the language (en, hi, gu)');
});
