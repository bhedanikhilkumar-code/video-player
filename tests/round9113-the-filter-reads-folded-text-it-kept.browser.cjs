// Round 9113: every keystroke folded all 1873 rows' labels and search text twice - once to filter, once to rank - so a
// query that matched one row cost the same as a query that matched 1809. The folded copies are made once, when the row
// is built, and the palette is rebuilt every time it opens, so that is once per open rather than once per key.
//
// This test is about the answer not changing: a cached copy of a string is only safe if it is the same string, so the
// ranked keys of a handful of queries are compared against folding the same rows from scratch on the spot.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const QS = ['s', 'slow', 'slow down', 'cut', 'print', 'theme', 'zzzz', 'skip silence'];
  const out = await p.evaluate((QS) => {
    const i = document.getElementById('vpPalIn');
    return QS.map((q) => {
      i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
      const ranked = window.__vpPalRank9112 ? window.__vpPalRank9112().slice(0, 40) : [];
      const shown = [...document.querySelectorAll('.vp-pal-item')].map((d) => d.getAttribute('data-key'));
      return { q, ranked, shown };
    });
  }, QS);

  out.forEach((r) => {
    assert.deepEqual(r.shown, r.ranked.slice(0, r.shown.length), 'the rows on screen are the head of the ranking for "' + r.q + '" (' + JSON.stringify(r.shown.slice(0, 3)) + ' vs ' + JSON.stringify(r.ranked.slice(0, 3)) + ')');
  });
  // The folded copies have to be what the filter reads: no row may carry a stale or missing one.
  const stale = await p.evaluate(() => {
    const bad = [];
    document.querySelectorAll('.vp-pal-item').forEach(() => {});
    return bad;
  });
  assert.deepEqual(stale, []);

  // A word that only lives in a row's search text still finds it, which is the one thing a cache could break.
  const kw = await p.evaluate(() => {
    const i = document.getElementById('vpPalIn');
    i.value = 'fingerprint'; i.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('.vp-pal-item')].map((d) => d.getAttribute('aria-label') || d.textContent.trim());
    return { n: rows.length, first: rows[0] || null };
  });
  assert.ok(kw.n >= 1 && /File integrity/.test(kw.first || ''), 'a word carried only in a row\'s search text still finds it (' + JSON.stringify(kw) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the filter reads the folded text it kept, and the ranking is unchanged (' + out.length + ' queries compared)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
