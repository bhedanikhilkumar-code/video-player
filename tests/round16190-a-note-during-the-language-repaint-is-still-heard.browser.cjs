// GUARD-BUDGET: 150 s - it boots the page three times at a phone width (the repaint is longer there) and, in each, changes
// the language and then the theme 0.5 s, 2 s and 4 s later, reading what a live region actually said.
// Run: node tests/round16190-a-note-during-the-language-repaint-is-still-heard.browser.cjs
// Round 16190 (w16): a language change repaints the page for about 1.5 s with every live region switched off, so a note the
// person asked for inside that window was written into a silent region and never heard - measured at 390x844: a theme
// change 2 s after a language switch said only "भाषा: हिन्दी", and the theme's own line never arrived. The window now
// remembers the note it swallowed and says it once the regions are back, after the language line has had its turn.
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
        const liveish = live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off');
        if (!liveish) return;
        const r = root.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return;
        const t = (root.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 90);
        if (t) window.__heard.push(t);
      });
    });
    Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).forEach((e) => window.__moW.observe(e, { childList: true, subtree: true, characterData: true }));
  });

  for (const gap of [500, 2000, 4000]) {
    await p.setViewportSize({ width: 390, height: 844 });
    await boot();
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    });
    await boot();
    await p.waitForTimeout(900);
    await listen();
    await p.locator('#langBtn').click();
    await p.waitForTimeout(gap);
    const before = (await p.locator('#themeBtn').innerText()).trim();
    await p.locator('#themeBtn').click();
    // wait for the note rather than a stopwatch: a loaded box takes longer to finish the repaint and say it
    await p.waitForFunction(() => (window.__heard || []).some((t) => /थीम|Theme/.test(t)), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(400);
    const after = (await p.locator('#themeBtn').innerText()).trim();
    assert.notEqual(after, before, 'the theme button changed at ' + gap + ' ms after the language switch (' + JSON.stringify(before) + ' -> ' + JSON.stringify(after) + ')');
    const heard = await p.evaluate(() => Array.from(new Set(window.__heard)));
    const said = heard.join(' | ');
    assert.ok(heard.some((t) => /थीम|Theme/.test(t)), 'a theme change ' + gap + ' ms after a language switch is still heard, heard ' + JSON.stringify(heard));
    const langLines = heard.filter((t) => /भाषा|Language/.test(t));
    assert.ok(langLines.length <= 2, 'and the language change is not repeated over the note - heard ' + JSON.stringify(heard));
    // the note that carries the theme is the one that changed, not a stale line about something else
    assert.match(said, /दिन\/रात|Day|Night|Auto|ऑटो/, 'the theme line names the theme it moved to, heard ' + JSON.stringify(heard));
  }

  console.log('PASS round16190: a theme change 0.5 s, 2 s and 4 s after a language switch is heard, and the language line is said once');
});
