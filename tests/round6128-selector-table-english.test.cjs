/* Round 6128 (w2): the selector table holds a second copy of some English text - the words it puts
   back when a language changes. Nothing checked that copy against the element, so it drifts: the
   Left / Right shortcut row grew from 5 seconds to 10 in the list while the table still said 5, and
   two sleep-fade labels were reworded in the markup while the table kept the older sentence. The
   table is what a reader sees after switching language and back, so the drift is visible.
   One entry is exempt: the queue mode message is built from the queue's own state, so a fixed
   sentence cannot match it. That entry is asserted below so it cannot grow.

   Two notes for whoever extends this:
   - The comparison is asymmetric on purpose. The table stores markup ("<b>Left / Right</b>") and an
     element's textContent never does, so tags come off the table side only. Stripping tags from both
     sides looks harmless and is not: once "&lt; / &gt;" is decoded it reads as a tag, the sc14 row
     loses its "< / >" and the row fails as a false positive. Decode after stripping, table side only.
   - window.__vpSetLangOnce('en') is a no-op - it returns early when the code is not one of the
     non-English languages - so it cannot be used to switch back in a test. Read the English before
     the switch, or reload. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const rows = [...src.matchAll(/\[\s*"(#[A-Za-z0-9_\-\.]+)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)]
    .map((m) => [m[1], JSON.parse('"' + m[2] + '"')]);
  assert.ok(rows.length > 500, 'the selector table should be there: ' + rows.length);

  const diffs = await p.evaluate((rows) => {
    const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    // the table holds markup (<b>Left / Right</b>), an element's textContent does not - and a
    // decoded "< / >" would look like a tag, so tags come off the table side only
    const norm = (s, isMarkup) => dec(String(s || '').replace(isMarkup ? /<[^>]*>/g : /^$/, '')).replace(/\s+/g, ' ').trim();
    const out = [];
    for (const [sel, en] of rows) {
      const el = document.querySelector(sel);
      if (!el) { out.push([sel, norm(en, true), '(no element)']); continue; }
      const got = norm(el.textContent) || norm(el.getAttribute('placeholder')) || norm(el.getAttribute('aria-label'));
      if (got !== norm(en, true)) out.push([sel, norm(en, true), got]);
    }
    return out;
  }, rows);

  const DYNAMIC = ['#queueModeMsg'];
  const real = diffs.filter((d) => !DYNAMIC.includes(d[0]));
  const dynamicFound = diffs.filter((d) => DYNAMIC.includes(d[0])).map((d) => d[0]);
  assert.deepEqual(dynamicFound, DYNAMIC, 'the dynamic entry changed: ' + JSON.stringify(dynamicFound));
  if (real.length) {
    console.error('FAIL: ' + real.length + ' selector rows hold English the element no longer shows:');
    real.forEach((d) => console.error(' - ' + d[0] + ' table: ' + JSON.stringify(d[1]) + ' element: ' + JSON.stringify(d[2])));
    throw new Error('selector table English drifted from the elements');
  }
  console.log('Round 6128 selector table: ' + rows.length + ' rows match their element, ' + DYNAMIC.length + ' dynamic entry exempt');
});
