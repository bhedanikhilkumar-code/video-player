// Round 14663 (w11): the Rate backlog card shows five rows and says how many are unrated, and nothing says the rest
// are not shown.
//
// The card lists up to five unrated favourites or history videos (todo.slice(0, 5)) above a counter that counts every
// unrated video in both lists ("7 videos have no rating yet"). With seven unrated the card shows five and the sentence
// reads as the whole backlog, so two videos never appear and nothing says so. The app's own cap sentences name what
// they leave out (rounds 14467 and 14496 did it for the downloads and bin caps).
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [];
  for (let i = 0; i < 7; i++) {
    favs.push({ id: 'vid' + String(91000000 + i), title: 'Backlog ' + i, at: Date.now() - (i + 1) * 60000 });
  }
  await p.evaluate((F) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
    localStorage.setItem('vp-rate.v1', '{}');
  }, favs);
  await p.reload({ waitUntil: 'load' });
  const deadline = Date.now() + 10000;
  let out = { count: '', rows: 0, card: '' };
  while (Date.now() < deadline) {
    out = await p.evaluate(() => {
      const c = document.getElementById('rbCount');
      const l = document.getElementById('rbList');
      const card = document.getElementById('rateBacklogCard');
      return {
        count: c ? (c.textContent || '').replace(/\s+/g, ' ').trim() : '',
        rows: l ? l.querySelectorAll('li').length : 0,
        card: card ? (card.textContent || '').replace(/\s+/g, ' ').trim() : ''
      };
    });
    if (out.rows >= 5 && /have no rating yet/.test(out.count)) break;
    await p.waitForTimeout(200);
  }
  assert.ok(/7 videos have no rating yet/.test(out.count), 'the counter names all seven unrated videos, got: ' + JSON.stringify(out.count));
  assert.equal(out.rows, 5, 'the list draws five rows, got: ' + out.rows);
  assert.ok(/Showing 5 of 7/.test(out.card),
    'the card says it shows five of the seven, got: ' + JSON.stringify(out.card.slice(0, 240)));
  console.log('PASS round 14663: the Rate backlog card names the rows it does not show');
});
