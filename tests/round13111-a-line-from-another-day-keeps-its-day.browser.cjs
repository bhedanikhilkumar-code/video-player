// Round 13111 (w12, timers lane): the card's lines carried a time but no day, so an event from Saturday and one from an hour
// ago read alike on a Monday - "at 8:24 AM" beside "at 7:24 AM", both sounding like this morning. The app wrote the
// timestamp, so it knows; this guard asserts that a person reading the card can tell the days apart, that today's lines are
// unchanged, and that the day boundary holds when the card is rendered just after midnight.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13111-a-line-from-another-day-keeps-its-day.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const DAY = /\((Sun|Mon|Tue|Wed|Thu|Fri|Sat|\u0930\u0935\u093f|\u0938\u094b\u092e|\u092e\u0902\u0917\u0932|\u092c\u0941\u0927|\u0917\u0941\u0930\u0941|\u0936\u0941\u0915\u094d\u0930|\u0936\u0928\u093f|\u0ab0\u0ab5\u0abf|\u0ab8\u0acb\u0aae|\u0aae\u0a82\u0a97\u0ab3|\u0aac\u0ac1\u0aa7|\u0a97\u0ac1\u0ab0\u0ac1|\u0ab6\u0ac1\u0a95\u0acd\u0ab0|\u0ab6\u0aa8\u0abf)\)/;

(async () => {
  await harness(async ({ p }) => {
    // the boundary case needs a clock at 00:01; every other case runs on the real one
    await p.context().addInitScript(() => {
      if (localStorage.getItem('vp-test-pinned') !== '1') return;
      const fixed = new Date(2026, 11, 21, 0, 1, 0, 0).getTime();
      const Real = Date;
      class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
      window.Date = Pinned;
    });
    const seed = (away, pinned) => p.evaluate((o) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.removeItem('vp-away-seen.v1');
      localStorage.setItem('vp-away.v1', JSON.stringify(o.a));
      localStorage.setItem('vp-test-pinned', o.p ? '1' : '0');
    }, { a: away, p: !!pinned });
    const openCard = async () => {
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.evaluate(() => { window.__vpAwayCard(); });
      await p.waitForFunction(() => !!document.getElementById('vpAway'), null, { timeout: 20000 });
      return p.evaluate(() => {
        const c = document.getElementById('vpAway');
        return [].map.call(c.querySelectorAll('#vpAwayList li'), (li) => ({ k: li.dataset.k || '', text: (li.textContent || '').replace(/\s+/g, ' ').trim() }));
      });
    };

    // 1) two days ago beside an hour ago: the older line names its day, the newer one does not, and both keep their time
    const now = Date.now();
    await seed([{ k: 'sleep', ts: now - 2 * 24 * 3600 * 1000, h: 1 }, { k: 'alarm', ts: now - 3600 * 1000, h: 1 }]);
    const shown = await openCard();
    assert.equal(shown.length, 2, 'both events are on the card (' + JSON.stringify(shown) + ')');
    const older = shown.filter((x) => x.k === 'sleep')[0] || {};
    const newer = shown.filter((x) => x.k === 'alarm')[0] || {};
    assert.match(older.text || '', /\d{1,2}:\d{2}/, 'the older line still has its time (' + JSON.stringify(older.text) + ')');
    assert.match(older.text || '', DAY, 'an event from another day says which day it was (' + JSON.stringify(older.text) + ')');
    assert.doesNotMatch(newer.text || '', DAY, 'an event from today does not carry a day it does not need (' + JSON.stringify(newer.text) + ')');

    // 2) yesterday counts too: the day is about the date, not about how long ago it was
    await seed([{ k: 'alarm', ts: now - 24 * 3600 * 1000, h: 1 }]);
    const yesterday = await openCard();
    assert.match(yesterday[0].text || '', DAY, 'an event from yesterday says which day it was (' + JSON.stringify(yesterday[0].text) + ')');

    // 3) today alone is unchanged: no brackets, just the time
    await seed([{ k: 'quiet', ts: now - 60000, h: 1 }]);
    const today = await openCard();
    assert.doesNotMatch(today[0].text || '', DAY, 'a line from today is just its time (' + JSON.stringify(today[0].text) + ')');

    // 4) the day boundary: the card is rendered at 00:01 holding an event from 23:59 last night and one from 00:00:30 today.
    // "Today" is decided once for the card, so the late event carries its day and the early one does not.
    await seed([
      { k: 'sleep', ts: new Date(2026, 11, 20, 23, 59, 0, 0).getTime(), h: 1 },
      { k: 'alarm', ts: new Date(2026, 11, 21, 0, 0, 30, 0).getTime(), h: 1 }
    ], true);
    const boundary = await openCard();
    const late = boundary.filter((x) => x.k === 'sleep')[0] || {};
    const early = boundary.filter((x) => x.k === 'alarm')[0] || {};
    assert.match(late.text || '', DAY, 'an event from 23:59 last night carries its day when the card is read at 00:01 (' + JSON.stringify(late.text) + ')');
    assert.doesNotMatch(early.text || '', DAY, 'and an event from 00:00:30 today does not (' + JSON.stringify(early.text) + ')');

    console.log('PASS a line from another day keeps its day, a line from today is unchanged, and the day boundary holds');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });
