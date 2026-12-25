// Round 12754 (w3-storage): the two stores the break reminder keeps have names on the storage card.
//
// The storage check card lists the biggest stores on the device by the name the app has for them, and a store
// with no name reads "Other data (vp-...)" - the one place the app shows a person a raw key. vp-breakwatch.v1
// (the watching counted since the last break, round 10738) and vp-break301.v1 (the end time of a break running
// right now, round 10757) were written by the page and had no name, so a person who opened the card while either
// held anything read "Other data (vp-breakwatch.v1)".
//
// Measured on the tip: with vp-breakwatch.v1 the only store on the device beside prefs and the tour flag, the
// card's first row read "Other data (vp-breakwatch.v1)1 KB" and __vpStoreName9462 answered "" for both keys.
// After this round the row reads "Break reminder count" and both keys answer with their own name.
//
// The second store's row cannot be driven the same way: a vp-break301.v1 holding a time in the future opens the
// break card at boot and a time in the past is deleted on boot, so the name is read through the same function the
// card paints from instead.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-breakwatch.v1', JSON.stringify({ sec: 180, at: Date.now() }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const card = await p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    const name = window.__vpStoreName9462;
    return {
      rows: [...panel.querySelectorAll('.bin-row')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()),
      watch: name ? name('vp-breakwatch.v1') : '(no namer)',
      brk: name ? name('vp-break301.v1') : '(no namer)',
      kept: localStorage.getItem('vp-breakwatch.v1') !== null,
    };
  });
  assert.ok(card.kept, 'the watching store is still on the device when the card is read: ' + JSON.stringify(card));
  const watchRow = card.rows.find((r) => r.indexOf('Break reminder count') === 0);
  assert.ok(watchRow, 'the card lists the watching store under its name: ' + JSON.stringify(card.rows));
  const otherRow = card.rows.find((r) => r.indexOf('Other data (vp-breakwatch.v1)') >= 0);
  assert.equal(otherRow, undefined, 'and no row calls it other data: ' + JSON.stringify(card.rows));
  assert.equal(card.watch, 'Break reminder count', 'the name the card paints from: ' + card.watch);
  assert.equal(card.brk, 'Break in progress', 'the break in progress has a name too: ' + card.brk);
  assert.deepEqual(errors, []);
  console.log('PASS the break stores are named on the storage card: ' + watchRow);
}).catch((error) => { console.error(error); process.exitCode = 1; });
