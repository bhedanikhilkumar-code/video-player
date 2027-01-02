// Round 13891 (w9-notes): the picks card's "Parked N days ago" reason reads the clock again.
//
// Measured on the base with the device clock moved while the page stayed open: two videos parked five and three days ago
// read "Parked 5 days ago" and "Parked 3 days ago", and twenty-six hours later, with the tab hidden and shown again, they
// still read the same. The reason is written when the card is painted and nothing repaints it - the same shape as the age
// sentences in rounds 13763, 13846 and 13796, on a card none of them covered.
//
// The card rebuilds its list when it is opened, so this only bites a tab left open; the tick now rewrites the reason in
// place, so nothing moves under a finger.
//
// What this file does not cover: the other two reasons ("Rated N stars, not played lately" and "You started this but never
// finished") carry no clock - they are fixed phrases - and the list itself is still rebuilt on open, which is the card's
// own design rather than a staleness.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__off = 0;
    const RealDate = Date, RealNow = RealDate.now.bind(RealDate);
    function FakeDate() {
      if (arguments.length === 0) return new RealDate(RealNow() + window.__off);
      return new (Function.prototype.bind.apply(RealDate, [null].concat(Array.prototype.slice.call(arguments))))();
    }
    FakeDate.now = () => RealNow() + window.__off;
    FakeDate.parse = RealDate.parse; FakeDate.UTC = RealDate.UTC; FakeDate.prototype = RealDate.prototype;
    window.Date = FakeDate;
    window.__advance = (ms) => { window.__off += ms; };
    window.__hide = (h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await p.evaluate(() => {
    const DAY = 86400000, now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [],
      later: [{ id: 'aaaaaaaaaa1', title: 'Parked one', ts: now - 3 * DAY },
              { id: 'bbbbbbbbbb2', title: 'Parked two', ts: now - 5 * DAY }] }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(1500);
  const read = () => p.evaluate(() => {
    const els = Array.from(document.querySelectorAll('#pkList .pk-w'));
    return { reasons: els.map(e => (e.textContent || '').trim()), marked: els.filter(e => !!e.dataset.pkts13891).length };
  });
  const first = await read();
  assert.equal(first.reasons.length, 2, 'premise: the picks card lists both parked videos: ' + JSON.stringify(first));
  assert.match(first.reasons.join(' | '), /Parked 5 days ago/, 'premise: the older one says five days: ' + JSON.stringify(first.reasons));
  assert.match(first.reasons.join(' | '), /Parked 3 days ago/, 'premise: the newer one says three: ' + JSON.stringify(first.reasons));
  assert.equal(first.marked, 2, 'premise: each parked reason carries the parked time it is rebuilt from: ' + JSON.stringify(first));

  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(26 * 3600000));
  await p.waitForTimeout(700);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(1400);
  const after = await read();
  assert.match(after.reasons.join(' | '), /Parked 6 days ago/, 'twenty-six hours on, the older one counts six days: ' + JSON.stringify(after.reasons));
  assert.match(after.reasons.join(' | '), /Parked 4 days ago/, 'and the newer one counts four: ' + JSON.stringify(after.reasons));
  assert.equal(after.marked, 2, 'and they are the same rows, rewritten rather than rebuilt: ' + JSON.stringify(after));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
