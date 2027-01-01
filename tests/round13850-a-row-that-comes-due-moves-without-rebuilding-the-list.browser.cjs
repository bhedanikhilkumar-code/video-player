// Round 13850 (w9-notes): a review row that comes due while the page is open moves to "Due now", and the list is not rebuilt around it.
//
// The three rounds before this one rewrote a sentence in place; this one moves a row between two lists. The card builds
// "Due now" and "Coming up" once, when it is painted, so a row whose deadline passed while the page stayed open kept
// sitting under "Coming up" saying "in 1 day" (daysTo clamps at one, so a due row never said "in 0 days") and without the
// Play and Reviewed buttons a due row carries. The tick now re-reads each row's deadline and rebuilds only the row whose
// side changed.
//
// The point of this guard is what it does NOT allow: the untouched row is marked on the DOM node itself, and after the
// move it must be the same node with the same text. A rebuild of the whole card would pass a count-based check and fail
// this one, which is the failure a person feels - the list repainting under a finger.
//
// What this file does not cover: a row leaving "Due now" (only "Reviewed" does that, and it repaints the card already),
// and a real backgrounded browser: the visibility flag and the event are fired by the test.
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
    localStorage.setItem('vp-review.v1', JSON.stringify({
      aaaaaaaaaa1: { t: 'Due soon', s: 1, d: now + 30000 },
      bbbbbbbbbb2: { t: 'Later one', s: 0, d: now + 3 * DAY }
    }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(1500);
  const read = () => p.evaluate(() => {
    const due = document.getElementById('rvDue'), next = document.getElementById('rvNext');
    const q = (root, id) => (root ? root.querySelector('[data-rvid13850="' + id + '"]') : null);
    const a = q(due, 'aaaaaaaaaa1'), b = q(next, 'bbbbbbbbbb2');
    return {
      dueHasHint: !!(due && due.querySelector('.hint')),
      dueRows: due ? due.querySelectorAll('[data-rvid13850]').length : -1,
      nextRows: next ? next.querySelectorAll('[data-rvid13850]').length : -1,
      aInDue: !!a,
      aButtons: a ? Array.from(a.querySelectorAll('button')).map(x => (x.textContent || '').trim()) : [],
      aText: a ? (a.textContent || '').trim() : null,
      bInNext: !!b,
      bWitness: b ? !!b.__witness13850 : null,
      bText: b ? (b.textContent || '').trim() : null
    };
  });
  const first = await read();
  assert.equal(first.nextRows, 2, 'premise: both reviews are under Coming up: ' + JSON.stringify(first));
  assert.equal(first.aInDue, false, 'premise: the one due in thirty seconds is not due yet: ' + JSON.stringify(first));
  assert.equal(first.dueHasHint, true, 'premise: nothing is due, so the card says so: ' + JSON.stringify(first));
  assert.ok(first.bText, 'premise: the untouched row has text to compare: ' + JSON.stringify(first));

  await p.evaluate(() => { document.querySelector('[data-rvid13850="bbbbbbbbbb2"]').__witness13850 = true; });
  const before = first.bText;

  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(40000));
  await p.waitForTimeout(700);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(1500);
  const after = await read();

  assert.equal(after.aInDue, true, 'the row whose deadline passed moved to Due now: ' + JSON.stringify(after));
  assert.ok(after.aButtons.indexOf('Play') >= 0, 'and it carries the buttons a due row has: ' + JSON.stringify(after.aButtons));
  assert.doesNotMatch(after.aText || '', /in \d+ day/, 'and it no longer claims days left: ' + JSON.stringify(after.aText));
  assert.equal(after.dueHasHint, false, 'and the "Nothing is due" line is gone: ' + JSON.stringify(after));
  assert.equal(after.bInNext, true, 'the row that is not due stayed under Coming up: ' + JSON.stringify(after));
  assert.equal(after.bWitness, true, 'and it is the same node, not a rebuilt one: ' + JSON.stringify(after));
  assert.equal(after.bText, before, 'and its text was not touched: ' + JSON.stringify({ before, after: after.bText }));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
