// Round 9216: every group the finder can caption has a caption in the person's language.
//
// Round 9215 gave the finder a new group for the card headings it now indexes. The caption is drawn with T(),
// and a missing entry there falls back to the English key, so on a Hindi phone the list would read "CARDS"
// over a set of Hindi rows - the same half-translated screen the fold and the language sweep exist to stop.
// The group name is written once per row as a literal, so the test reads the literals the code writes and
// requires each to have a Hindi and a Gujarati caption, failing by naming the group that does not. The live
// half reads the caption off a Hindi page, because a translation table can be right while the caption is not
// drawn through it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const groups = [...new Set([...src.matchAll(/group: "([^"]+)"/g)].map((m) => m[1]))].sort();
assert.ok(groups.length >= 6, 'the finder writes its group names: ' + groups.join(', '));

const untranslated = groups.filter((g) => {
  const at = src.indexOf('"' + g + '": [');
  if (at < 0) return true;
  const row = src.slice(at, src.indexOf(']', at));
  const parts = row.slice(row.indexOf('[') + 1).split(',');
  return parts.length < 2 || parts.some((p) => p.replace(/["\s]/g, '').length === 0);
});
assert.deepEqual(untranslated, [], 'every finder group has a Hindi and a Gujarati caption: ' + untranslated.join(', '));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
  await p.waitForTimeout(400);
  const heads = await p.evaluate(() => [...new Set([...document.querySelectorAll('h2, h3, h4')]
    .map((h) => h.textContent.replace(/\s+/g, ' ').replace(/[\u2605\u2606\ud83d\udccc]/g, '').trim())
    .filter((t) => t && t.length >= 3 && t.length <= 60))].slice(0, 20));
  const capsFor = (q) => p.evaluate((q) => {
    const box = document.getElementById('vpPalIn');
    box.focus(); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
    return [...document.querySelectorAll('.vp-pal-grp')].filter((c) => c.offsetParent !== null).map((c) => c.textContent.replace(/\s+/g, ' ').trim());
  }, q);
  let cardCaption = '';
  const seen = [];
  for (const h of heads) {
    const caps = await capsFor(h);
    caps.forEach((c) => seen.push(c));
    if (caps.indexOf('\u0915\u093e\u0930\u094d\u0921') >= 0) { cardCaption = '\u0915\u093e\u0930\u094d\u0921'; break; }
  }
  assert.equal(cardCaption, '\u0915\u093e\u0930\u094d\u0921', 'the card caption is drawn in Hindi on a Hindi page, not as "Cards": ' + JSON.stringify(seen.slice(0, 8)));
  assert.deepEqual(seen.filter((c) => /^cards$/i.test(c)), [], 'no caption falls back to the English group name: ' + JSON.stringify(seen));
  console.log('PASS every finder group has a Hindi and a Gujarati caption (' + groups.length + ' groups), and the card caption reads ' + cardCaption + ' on a Hindi page');
});
