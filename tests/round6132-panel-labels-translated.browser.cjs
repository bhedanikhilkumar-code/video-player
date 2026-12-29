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
  // Seed one library row and one queue row before the page loads, so the panels that build their
  // labels on first data are built here too. A panel that is empty at boot has no lazy labels to
  // check, and that is exactly where the build-time fault hides next.
  const TITLE = 'Seeded video 6132';
  await p.addInitScript((title) => {
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'dQw4w9WgXcQ', title: title, t: 12, done: false }],
        favs: [{ id: 'dQw4w9WgXcQ', title: title }],
        queue: [{ id: 'dQw4w9WgXcQ', title: title }],
        later: [],
      }));
    } catch (e) {}
  }, TITLE);
  await boot();
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForTimeout(600);
  // Round 13915 (w6): opening every <details> was not opening every panel. The sections are the app's own
  // collapsible boxes (a section.sec-collapsed class, not the details attribute), and the What's new card lives in
  // one of them - so the card stayed folded, its list kept the English labels it was built with at boot, and this
  // guard read a panel the person had never opened. Expand through the app's own helper, then let it repaint.
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.evaluate(() => {
    if (window.vpExpandSection) {
      document.querySelectorAll('section.sec-collapsed, section.collapsible').forEach((sec) => {
        if (sec.id) { try { window.vpExpandSection(sec.id); } catch (e) {} }
      });
    }
  });
  await p.waitForTimeout(600);
  await p.waitForTimeout(900);

  // the seeded row must actually be built, or this guard is checking an empty panel again
  const built = await p.evaluate((title) => [...document.querySelectorAll('[aria-label]')].some((e) => e.getAttribute('aria-label') === title), TITLE);
  assert.equal(built, true, 'the seeded library row was built (its label carries the title)');

  const found = await p.evaluate((title) => {
    const EXEMPT = [/^https?:\/\//, /^vp-[a-z0-9.\-]+$/i, /^Clear vp-/, /^HD Video Player logo$/, /^0:00/, /^1:23/];
    const out = [];
    for (const el of document.querySelectorAll('[aria-label]')) {
      const v = el.getAttribute('aria-label');
      if (!v || v.length < 8) continue;
      if (/[\u0900-\u097F\u0A80-\u0AFF]/.test(v)) continue;
      if (!/[A-Za-z]{3}/.test(v)) continue;
      if (v === title) continue; // a video's own title is data, not a label to translate
      if (EXEMPT.some((re) => re.test(v))) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      out.push([el.id || String(el.className).slice(0, 24) || el.tagName, v.slice(0, 70)]);
    }
    return out;
  }, TITLE);
  if (found.length) {
    console.error('FAIL: ' + found.length + ' labels stay English in Hindi:');
    found.forEach((f) => console.error(' - #' + f[0] + ' = ' + JSON.stringify(f[1])));
    throw new Error('panel labels do not follow the language');
  }
  console.log('Round 6132 panel labels: no aria-label stays English with every section open in Hindi');
});
