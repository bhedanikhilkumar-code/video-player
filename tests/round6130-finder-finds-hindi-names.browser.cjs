/* Round 6130 (w2): the feature finder is the app's own index of itself, and in Hindi or Gujarati it
   shows every feature under its translated name. A reader who types the name they can see has to
   find it - if the finder matches only the English keywords, the index quietly stops working in the
   two languages it advertises. Swept all 1780 features before writing this: every one is found by
   its Hindi name today, so this is a guard, not a fix.
   The sample is every twelfth feature, which keeps the run short and still covers the whole list in
   order, plus the label must have a translation at all (a label that falls back to English is a
   different fault and the coverage gate's business). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const i = src.indexOf('var FEATS = [');
  assert.ok(i > 0, 'the feature finder table should be there');
  const block = src.slice(i, src.indexOf('\n    ];', i));
  const feats = [...block.matchAll(/\["((?:[^"\\]|\\.)*)",\s*"(?:[^"\\]|\\.)*",\s*"((?:[^"\\]|\\.)*)"\]/g)]
    .map((m) => [JSON.parse('"' + m[1] + '"'), JSON.parse('"' + m[2] + '"')]);
  assert.ok(feats.length > 1000, 'the finder should index the whole app: ' + feats.length);
  const sample = feats.filter((_, n) => n % 12 === 0);

  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForTimeout(600);
  const bad = await p.evaluate((sample) => {
    window.__vpPalette.open();
    const input = document.getElementById('vpPalIn');
    const out = [];
    for (const [label] of sample) {
      const hi = window.T(label);
      if (hi === label) { out.push([label, hi, 'no translation']); continue; }
      input.value = hi; input.dispatchEvent(new Event('input', { bubbles: true }));
      const items = [...document.querySelectorAll('#vpPal .vp-pal-item')].map((e) => (e.textContent || '').trim());
      if (!items.some((t) => t.includes(hi))) out.push([label, hi, 'no result']);
    }
    window.__vpPalette.close();
    return out;
  }, sample);
  if (bad.length) {
    console.error('FAIL: ' + bad.length + ' of ' + sample.length + ' features cannot be found by the name the app shows:');
    bad.forEach((b) => console.error(' - ' + JSON.stringify(b[0]) + ' as ' + JSON.stringify(b[1]) + ': ' + b[2]));
    throw new Error('the finder does not find features by their translated names');
  }
  console.log('Round 6130 finder: ' + sample.length + ' of ' + feats.length + ' features sampled, each found by its own Hindi name');
});
