// Round 9215: every heading the page draws is a heading the finder finds.
//
// Round 9214 fixed three headings by hand. The rows the finder keeps only carry the headings somebody
// remembered to add, so the next card written without an entry would answer "No matches." over the very
// words it prints - which is what the three were. The page writes its own headings, so the finder reads them
// from the page now, and this test holds that: it takes every heading the page draws (h2, h3, h4 outside the
// finder itself), types each one as written, and requires a row labelled with it. A heading that only reads
// its words back in English on a Hindi page is the same failure one language over, so the last block reads a
// sample of them again on a Hindi page.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const headings = () => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('h2, h3, h4').forEach((h) => {
      const t = h.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim();
      if (!t || t.length < 3 || t.length > 60) return;
      if (h.closest('#vpPal')) return;
      if (!h.closest('[id]')) return;
      out.push(t);
    });
    return [...new Set(out)];
  });

  const ask = (q) => p.evaluate((q) => {
    const box = document.getElementById('vpPalIn');
    box.focus(); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
    const items = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
    return { n: items.length, labels: items.map((x) => x.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim()) };
  }, q);

  const list = await headings();
  assert.ok(list.length > 200, 'the page draws its headings: ' + list.length + ' found');
  await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
  await p.waitForTimeout(400);

  const missing = [];
  for (const h of list) {
    const got = await ask(h);
    if (got.labels.indexOf(h) < 0) missing.push(h + ' (' + got.n + ' results, first: ' + JSON.stringify(got.labels.slice(0, 2)) + ')');
  }
  assert.deepEqual(missing, [], 'every heading finds a row named after it: ' + missing.slice(0, 8).join(' | '));

  // The rows are read off the page, so a Hindi page indexes Hindi headings without a second translation.
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  const hi = (await headings()).slice(0, 25);
  assert.ok(hi.some((h) => /[\u0900-\u097F]/.test(h)), 'the Hindi page draws Hindi headings');
  await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
  await p.waitForTimeout(400);
  const missingHi = [];
  for (const h of hi) {
    const got = await ask(h);
    if (got.labels.indexOf(h) < 0) missingHi.push(h + ' (' + got.n + ' results)');
  }
  assert.deepEqual(missingHi, [], 'a Hindi heading finds a Hindi row: ' + missingHi.slice(0, 5).join(' | '));
  console.log('PASS every heading the page draws finds a row named after it (' + list.length + ' headings, ' + hi.length + ' re-read in Hindi)');
});
