// Round 13846 (w9-notes): the Watch later row's "Added ..." and the bin row's "today" and "N days left" read the clock again.
//
// Measured on the base with the device clock moved while the page stayed open: a Watch later row saved a minute ago read
// "Added today" and still read "Added today" twenty-six hours later, and a bin row removed two hours ago read
// "today - 30 days left" and kept both sentences while its deadline moved a day closer. Both sentences were written when
// the row was built and nothing repainted them. They ride the age registry from round 13763 now: a minute tick for a tab
// that stays open, and a repaint when the tab comes back, the text rewritten in place so a row does not move under a
// finger. The two bin sentences are checked separately, because they are two numbers off one timestamp: the age reads the
// clock forward from the removal, and the deadline counts back from the 30 days the panel names.
//
// What this file does not cover: a bin row whose deadline passes while the page is open (the load filter drops it, and a
// repaint is not a re-read - that would need the list rebuilt), and a real backgrounded browser: the visibility flag and
// the event are fired by the test.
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
    const DAY = 86400000, HOUR = 3600000, now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [],
      later: [{ id: 'aaaaaaaaaa1', title: 'Later one', ts: now - 60000 }]
    }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([
      { item: { id: 'bbbbbbbbbb2', title: 'Bin late' }, list: 'later', at: now - 28 * DAY },
      { item: { id: 'cccccccccc3', title: 'Bin fresh' }, list: 'favs', at: now - 2 * HOUR }
    ]));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const read = () => p.evaluate(() => {
    const add = document.querySelector('[data-lts13846]');
    const bin = Array.from(document.querySelectorAll('[data-bat13846]')).map(el => (el.textContent || '').trim());
    return { added: add ? (add.textContent || '').trim() : null, bin: bin };
  });
  const first = await read();
  assert.ok(first.added, 'premise: a Watch later row carries the saved time its age is rebuilt from: ' + JSON.stringify(first));
  assert.match(first.added, /Added today/, 'premise: a row saved a minute ago reads today: ' + JSON.stringify(first.added));
  assert.equal(first.bin.length, 4, 'premise: two bin rows, each with an age and a deadline: ' + JSON.stringify(first.bin));
  assert.ok(first.bin.indexOf('28 days ago') >= 0 || /28 days ago/.test(first.bin.join(' | ')), 'premise: a row removed 28 days ago says so: ' + JSON.stringify(first.bin));
  assert.match(first.bin.join(' | '), /2 days left/, 'premise: and it has two days of the thirty left: ' + JSON.stringify(first.bin));
  assert.match(first.bin.join(' | '), /today/, 'premise: a row removed two hours ago reads today: ' + JSON.stringify(first.bin));

  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(26 * 3600000));
  await p.waitForTimeout(700);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(1400);
  const after = await read();
  assert.match(after.added, /Added yesterday/, 'twenty-six hours on, the Watch later row counts a day: ' + JSON.stringify(after.added));
  assert.match(after.bin.join(' | '), /1 day left/, 'and the bin row a day from its deadline says one day left: ' + JSON.stringify(after.bin));
  assert.match(after.bin.join(' | '), /yesterday/, 'and the row removed two hours ago now reads yesterday: ' + JSON.stringify(after.bin));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
