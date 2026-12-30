// Round 9656 (w2): on a Hindi or Gujarati page the feature finder carried three English rows out of 1,890 -
// "Save Watch later as a text file", "Save favourites as a text file" (both named only in English, with no
// translation row anywhere) and "Welcome back" (a row built from the greeting card's heading, which the page
// ships in English and only translates once the card has something to say - so on a page where the card was
// hidden, the finder offered an English row for a card that was not there).
//
// The test reads the finder as a person does: open it on a hi page and on a gu page and look at every row's
// label. A row that is still all Latin letters is a row in the wrong language, and the failure names it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });

  const openFinder = async () => {
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    await p.keyboard.down('Control');
    await p.keyboard.press('k');
    await p.keyboard.up('Control');
    await p.waitForTimeout(700);
    assert.ok(await p.locator('#vpPal').isVisible(), 'the finder opens');
  };
  const rows = () => p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#vpPalList .vp-pal-item'), (e) => ({
    text: (e.textContent || '').replace(/\s+/g, ' ').replace(/☆/g, '').trim(),
    key: e.getAttribute('data-key') || ''
  })));
  // All Latin letters, at least two in a row, and no Indic character anywhere: the shape of an untranslated row.
  const english = (list) => list.filter((r) => /[A-Za-z]{2}/.test(r.text) && !/[^\x20-\x7E]/.test(r.text) && !/^[\d\s.,:%x+/-]+$/.test(r.text));

  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'), { lang: l })));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await openFinder();
    // Round 9114 changed what a person sees first: each group shows its first forty and offers the rest behind a
    // row that says how many are behind it ("Show the other 1762 in Features"). The catalogue is still indexed in
    // full - it is the DOM that is short until that row is pressed - so the test presses it, the way a reader does,
    // and then checks every row in the catalogue rather than the first screen of it. That is a stronger claim than
    // the count this test made before, not a number lowered to whatever the page returns.
    let list = await rows();
    for (let i = 0; i < 8; i++) {
      const more = p.locator('#vpPalList .vp-pal-item:not([data-key])');
      if (!(await more.count())) break;
      const before = list.length;
      await more.first().click();
      await p.waitForTimeout(400);
      list = await rows();
      assert.ok(list.length > before, 'the "show the other N" row reveals more rows (' + before + ' -> ' + list.length + ')');
    }
    assert.ok(list.length > 1500, 'the finder is really populated on the ' + lang + ' page: the whole catalogue, not just the first forty of each group (' + list.length + ' rows)');
    const left = english(list);
    assert.equal(left.length, 0, 'no finder row is left in English on a ' + lang + ' page (found ' + left.length + ': ' + left.slice(0, 6).map((r) => JSON.stringify(r.text)).join(', ') + ')');
    // The two list rows now read the page's language, which is the case this round was for.
    const later = list.filter((r) => r.key === 'feat:#laterTxtBtn');
    const favs = list.filter((r) => r.key === 'feat:#favTxtBtn');
    assert.equal(later.length, 1, 'the Watch later text-file row is in the finder once');
    assert.equal(favs.length, 1, 'the favourites text-file row is in the finder once');
    assert.ok(!/[A-Za-z]{2}/.test(later[0].text) && !/[A-Za-z]{2}/.test(favs[0].text), 'both text-file rows read the page language (' + JSON.stringify(later[0].text) + ', ' + JSON.stringify(favs[0].text) + ')');
    // A card the page has hidden is not a card the finder offers: the greeting card is hidden on a device with
    // no history to greet, and its heading is still the English the page ships with.
    assert.ok(await p.evaluate(() => { const c = document.getElementById('greetCard296'); return !c || c.hidden; }), 'the greeting card is hidden in this state');
    // (The Features row for that card is a hand-written row that points at the card; it is translated and is not
    // what this round was about. It is the heading-built row - the one that carried the page's English - that goes.)
    const greet = list.filter((r) => /^head:greet/i.test(r.key));
    assert.equal(greet.length, 0, 'a hidden card is not indexed by its heading (found ' + greet.map((r) => JSON.stringify(r.key)).join(', ') + ')');
  }
  assert.deepEqual(errors, []);
});
