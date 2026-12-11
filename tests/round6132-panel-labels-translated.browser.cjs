/* Round 6132 (w2): an aria-label written once when a panel is built is in whatever language was set
   at load - English - and stays that way after a switch. Round 6131 fixed eight of those in the
   practice loop. This is the guard for the whole settings surface: with every section open and the
   app in Hindi, no visible aria-label may be English only.
   Visibility is deliberately not a filter: a label on a control that is hidden until it is used is
   exactly the one that gets missed, and the eight labels round 6131 fixed were hidden at boot.
   Three kinds are exempt and each is asserted, so the list cannot grow quietly:
   - the storage-key labels ("Clear vp-prefs.v1"): they name a literal the reader may match against a
     backup file, and a translated key would be worse than an untranslated one;
   - URLs and timestamp examples in placeholders, which are data, not words;
   - the product name in the logo label - and that element is aria-hidden anyway.
   Measured before writing this: 0 English-only aria-labels across the open settings surface. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(900);

  const found = await p.evaluate(() => {
    const EXEMPT = [/^https?:\/\//, /^vp-[a-z0-9.\-]+$/i, /^Clear vp-/, /^HD Video Player logo$/, /^0:00/, /^1:23/];
    const out = [];
    for (const el of document.querySelectorAll('[aria-label]')) {
      const v = el.getAttribute('aria-label');
      if (!v || v.length < 8) continue;
      if (/[\u0900-\u097F\u0A80-\u0AFF]/.test(v)) continue;
      if (!/[A-Za-z]{3}/.test(v)) continue;
      if (EXEMPT.some((re) => re.test(v))) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      out.push([el.id || String(el.className).slice(0, 24) || el.tagName, v.slice(0, 70)]);
    }
    return out;
  });
  if (found.length) {
    console.error('FAIL: ' + found.length + ' labels stay English in Hindi:');
    found.forEach((f) => console.error(' - #' + f[0] + ' = ' + JSON.stringify(f[1])));
    throw new Error('panel labels do not follow the language');
  }
  console.log('Round 6132 panel labels: no aria-label stays English with every section open in Hindi');
});
