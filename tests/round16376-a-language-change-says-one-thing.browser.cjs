// GUARD-BUDGET: 120 s - one boot at a phone width, one language tap, 4.5 s of listening; measured ~25 s on this box
// Run: node tests/round16376-a-language-change-says-one-thing.browser.cjs
// Round 16376 (w30): the offline shelf's empty sentence carried role="status", so the language repaint rebuilt it and a
// screen reader heard it as a status. Measured at 390x844 with a real tap on the language chip: "Language: Hindi" is
// announced, and two to three seconds later the shelf says "No offline files yet. Choose files you own from this device."
// in the new language - a line the person never asked for, in the middle of a switch that is meant to say one thing.
//
// The guard holds the claim: one tap on the language chip is one announcement, and it is the language's own line.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__heard = []; window.__seq = 0;
    const rid = (r) => { if (!r.dataset.w30rid) r.dataset.w30rid = 'R' + (++window.__seq); return r.dataset.w30rid; };
    const region = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e && e !== document.body) {
        const live = (e.getAttribute && e.getAttribute('aria-live') || '').toLowerCase();
        const role = (e.getAttribute && e.getAttribute('role') || '').toLowerCase();
        if (live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off')) return e;
        e = e.parentElement;
      }
      return null;
    };
    new MutationObserver((ms) => {
      ms.forEach((m) => {
        const nodes = m.type === 'childList' ? m.addedNodes : [m.target];
        nodes.forEach((n) => {
          const t = (n.textContent || '').trim();
          if (!t) return;
          const r = region(n);
          if (!r || r.closest('[aria-hidden="true"]') || r.closest('[inert]')) return;
          window.__heard.push({ region: rid(r), id: r.id || null, text: t.replace(/\s+/g, ' ').slice(0, 60) });
        });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.__heard = []; });
  await p.locator('#langBtn').click();
  await p.waitForTimeout(4500);
  const heard = await p.evaluate(() => window.__heard);
  const lines = heard.map((h) => h.text);
  const language = heard.filter((h) => /भाषा|Language|ભાષા/.test(h.text));
  assert.ok(language.length >= 1, 'the language change itself is announced, heard ' + JSON.stringify(heard));
  assert.equal(heard.length, 1, 'a language change is one announcement, heard ' + JSON.stringify(heard));
  console.log('PASS round16376: a language change says the language once and nothing else - heard ' + JSON.stringify(lines));
});
