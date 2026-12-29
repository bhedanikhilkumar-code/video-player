// Round 13796 (w9-notes): the review row's "in N days" reads the clock again when the tab comes back.
//
// Measured on the base with the device clock moved while the page stayed open: a review row seeded three days out read
// "Review 2 of 5 - in 3 days" and still read "in 3 days" twenty-six hours later, because the count was written when the
// row was built and nothing repainted it. It rides the age registry from round 13763 now: a minute tick for a tab that
// stays open, and a repaint when the tab comes back.
//
// What this file does not cover: a row that becomes due while the page is open (it would have to move from "Coming up" to
// "Due now", which is a list rebuild rather than a text rewrite - its own round if it matters), and a real backgrounded
// browser: the visibility flag and the event are fired by the test.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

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
    localStorage.setItem('vp-review.v1', JSON.stringify({ dQw4w9WgXcQ: { t: 'fixture', s: 1, d: now + 3 * DAY } }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(1500);
  const read = () => p.evaluate(() => {
    const el = document.querySelector('.rv-m');
    return { text: el ? (el.textContent || '').trim() : null, marked: el ? !!el.dataset.rvid13796 : null };
  });
  const first = await read();
  assert.ok(first.text, 'premise: a review row is on screen: ' + JSON.stringify(first));
  assert.match(first.text, /in 3 days/, 'premise: a review three days out reads three days: ' + JSON.stringify(first.text));
  assert.equal(first.marked, true, 'premise: the row carries the id its count is rebuilt from: ' + JSON.stringify(first));

  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(26 * 60 * 60 * 1000));
  await p.waitForTimeout(700);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(1200);
  const after = await read();
  assert.match(after.text, /in 2 days/, 'twenty-six hours on, the row counts two days: ' + JSON.stringify(after.text));
  assert.equal(after.marked, true, 'and it is the same row, rewritten rather than rebuilt: ' + JSON.stringify(after));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
