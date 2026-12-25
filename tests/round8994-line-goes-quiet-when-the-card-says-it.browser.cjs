// Round 8994: with a word in the search box and more than one filter on, the line above the list said
// "Nothing matches while these filters are on." while the card under the list said the same fact in other
// words. One fact, said once: when the card already names the filters, the line stays quiet. A word that
// matches nothing is still the word's fault, so that case keeps its line and its silent card.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', favRated: true, favHideShorts: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], queue: [],
      favs: [
        { id: 'dQw4w9WgXcQ', title: 'alpha one', dur: 900, ts: 1 },
        { id: 'dQw4w9WgXc2', title: 'alpha two', dur: 900, ts: 2 },
        { id: 'dQw4w9WgXc3', title: 'alpha three', dur: 900, ts: 3 }
      ]
    }));
  });
  await boot();

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  const card = (await p.locator('#favList').textContent()).trim();
  assert.match(card, /Only rated/, 'the card names the filter that is excluding rows (' + card + ')');
  const line = (await p.locator('#libSearchMsg').textContent()).trim();
  assert.equal(line, '', 'and the line above does not say the same fact again (' + line + ')');

  // The word matching nothing is the word's doing, so that line stays and the card stays quiet.
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  const line2 = (await p.locator('#libSearchMsg').textContent()).trim();
  assert.equal(line2, 'Nothing matches. Try another word.', 'a real miss still names the word (' + line2 + ')');
  const card2 = (await p.locator('#favList').textContent()).trim();
  assert.doesNotMatch(card2, /match these filters/, 'and the card does not blame the filters for it (' + card2 + ')');

  console.log('PASS the message line goes quiet when the card already names the filters');
}).catch((e) => { console.error(e); process.exitCode = 1; });
