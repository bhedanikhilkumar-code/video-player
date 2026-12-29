// Round 14686 (w11): the Dust off favourites card shows five rows and says nothing about the rest.
//
// pick() slices the dusty favourites to five and the card's button says "Queue these 5", so a person with eight dusty
// favourites sees five rows, is offered five, and the other three are never mentioned. The card holds the count it needs
// (it filters the whole list before slicing) and the app's other capped cards name what they leave out - "Top 5 of 8
// videos" on the most-watched card, and "Showing 5 of 7." on the Rate backlog card (round 14663).
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [];
  for (let i = 0; i < 8; i++) {
    favs.push({ id: 'vid' + String(92000000 + i), title: 'Dusty ' + i, at: Date.now() - (i + 1) * 60000 });
  }
  await p.evaluate((F) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
  }, favs);
  await p.reload({ waitUntil: 'load' });
  const deadline = Date.now() + 10000;
  let out = { rows: 0, card: '' };
  while (Date.now() < deadline) {
    out = await p.evaluate(() => {
      const l = document.getElementById('dustList');
      const card = document.getElementById('dustCard11368') || (l ? l.closest('details') : null);
      return {
        rows: l ? l.querySelectorAll('li').length : 0,
        card: card ? (card.textContent || '').replace(/\s+/g, ' ').trim() : ''
      };
    });
    if (out.rows >= 5 && /Queue these 5/.test(out.card)) break;
    await p.waitForTimeout(200);
  }
  assert.equal(out.rows, 5, 'the card draws five rows, got: ' + out.rows);
  assert.ok(/Queue these 5/.test(out.card), 'the card offers the five it shows, got: ' + JSON.stringify(out.card.slice(0, 200)));
  assert.ok(/Showing 5 of 8/.test(out.card), 'the card says three are not shown, got: ' + JSON.stringify(out.card.slice(0, 240)));
  console.log('PASS round 14686: the Dust off favourites card names the rows it does not show');
});
