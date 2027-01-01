// Round RRRR (queue lane): the shortcut sheet's find box answers a one-letter question with the rows that carry that key.
// Measured on 2026-12-25: typing "m" showed "Home / End: jump to the start..." because "home" contains an m, and "a" showed
// "Space or K: play / pause" because "space" contains an a. The rule the panel already states is that a single character is
// a question about a key; this guard holds the sheet to it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  await p.evaluate(() => document.body.focus());
  await p.keyboard.press('?');
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => !!document.getElementById('scHelpOverlay')), true, '? opens the full-size shortcut sheet');

  const find = async (q) => p.evaluate(async (q) => {
    const box = document.getElementById('scSheetFind');
    box.value = q;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    const lis = Array.prototype.slice.call(document.querySelectorAll('#scHelpOverlay .sc-help-list li'));
    const shown = lis.filter((li) => !li.hidden).map((li) => ({
      text: (li.textContent || '').replace(/\s+/g, ' ').trim(),
      caps: Array.prototype.map.call(li.querySelectorAll('b'), (b) => (b.textContent || '').replace(/\s+/g, ' ').trim())
    }));
    return { shown, count: (document.getElementById('scSheetFindCount') || {}).textContent || '' };
  }, q);

  // every shown row must carry the key the reader typed, as a whole key and not as a letter inside another word
  const carries = (row, q) => row.caps.some((cap) => String(cap).toLowerCase().split(/[+\/]/).map((t) => t.trim()).indexOf(q) >= 0);

  for (const q of ['m', 'a', 'j', 'l', 'h', 'e', 's']) {
    const r = await find(q);
    assert.ok(r.shown.length > 0, 'the box answers "' + q + '" with at least one row');
    const wrong = r.shown.filter((row) => !carries(row, q));
    assert.deepEqual(wrong.map((w) => w.text), [], 'every row shown for "' + q + '" carries that key, and not just a letter inside another word (' + r.count + ')');
  }

  // a longer word still searches the sentence, which is how someone finds a key by name
  const home = await find('home');
  assert.ok(home.shown.some((row) => /Home \/ End/.test(row.text)), 'typing "home" still finds the Home / End row');
  const vol = await find('volume');
  assert.ok(vol.shown.length >= 3, 'typing "volume" still finds the rows that mention the volume');

  console.log('sheetfind: a one-letter query answers with the key it names, and a word still finds its rows');
});
