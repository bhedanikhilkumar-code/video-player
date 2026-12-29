// Round 13042 (w3-storage): the storage card counts what the tour just wrote.
//
// The card paints once at boot. The tour's own close() writes vp-tour.v1 from the page's inline script, and nothing queues
// the card to repaint, so after a person dismisses the tour the card still reads "7 entries" and has no tour row - while the
// check panel, painted on demand, counts eight. Two counts of the same stores on one screen, and the eighth is a store the
// card can clear.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2000);

  const before = await p.evaluate(() => ({
    tour: !!document.getElementById('tourOverlay'),
    hasKey: !!localStorage.getItem('vp-tour.v1'),
  }));
  assert.ok(before.tour && !before.hasKey, 'the tour is up on a fresh profile and has not been dismissed yet');

  const skipped = await p.evaluate(() => {
    const b = document.getElementById('tourSkip');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(skipped, 'the tour still offers a way out');
  await p.waitForTimeout(900);

  const out = await p.evaluate(() => {
    const key = !!localStorage.getItem('vp-tour.v1');
    const card = document.getElementById('storageCard298') || document.getElementById('storRow');
    const cardText = card ? card.textContent.replace(/\s+/g, ' ').trim() : '';
    const m = /\((\d+) entr/.exec(cardText);
    const cardCount = m ? Number(m[1]) : null;
    const cardRows = [...(card ? card.querySelectorAll('[id]') : [])].map((n) => n.id).filter((id) => /^storKey/.test(id) || /^storRow/.test(id));
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('vp-') === 0) keys.push(k); }
    return { key, cardText: cardText, cardCount, cardRows, stores: keys.length, keys };
  });

  assert.ok(out.key, 'dismissing the tour wrote the marker');
  assert.ok(out.cardCount !== null, 'the card still carries its count (' + out.cardText.slice(0, 120) + ')');
  assert.equal(out.cardCount, out.stores,
    'the card counts every store the app holds, including the one the tour just wrote (' + out.cardCount + ' on the card, ' +
    out.stores + ' in the device: ' + out.keys.join(', ') + ')');
  assert.ok(/First-run tour/.test(out.cardText), 'and the card lists the tour store it can clear (' + out.cardText.slice(0, 240) + ')');

  console.log('PASS the card counts what the tour just wrote (' + out.cardCount + ' entries, tour store listed)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
