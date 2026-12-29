// Round 13017 (w2): the queue's drop chips name the lock, not an empty list.
//
// Drop Shorts and Drop 30+ min skip pinned rows, count only the unpinned ones, and on a count of zero said there was no
// such upcoming video at all - while the pinned row of exactly that kind sat in the list on screen, locked. Clear upcoming
// and Keep next 10 already answer the pinned case in words ("Only pinned videos upcoming - pinned rows stay." and "Only
// pinned videos past the kept ten - pinned rows stay."); the two drop chips are the ones that still pretend there was
// nothing to do.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const seed = async (queue, hist) => {
    await p.evaluate(({ q, h }) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: h || [] }));
      var t = document.getElementById('vpToast');
      if (t) t.textContent = '';
    }, { q: queue, h: hist || [] });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) {
      await p.locator('#library .sec-toggle').click();
    }
    await p.waitForTimeout(250);
  };

  const press = async (sel) => {
    await p.evaluate(() => {
      var t = document.getElementById('vpToast');
      if (t) t.textContent = '';
      window.__notes13017 = [];
      var grab = function () {
        var el = document.getElementById('vpToast');
        var x = el ? el.textContent : '';
        if (x && window.__notes13017.indexOf(x) < 0) window.__notes13017.push(x);
      };
      new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await p.locator(sel).click();
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__notes13017 || []);
  };

  const queueNow = () => p.evaluate(() => {
    var lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return (lib.queue || []).map(function (x) { return { id: x.id, pin: x.pin === true }; });
  });

  const PINNED_ONLY = 'Only pinned videos upcoming - pinned rows stay.';

  await seed([{ id: 'aaaaaaaaaaa', title: 'Pinned short', pin: true }, { id: 'bbbbbbbbbbb', title: 'Long one' }],
    [{ id: 'aaaaaaaaaaa', dur: 30, t: 0, ts: Date.now() }, { id: 'bbbbbbbbbbb', dur: 2400, t: 0, ts: Date.now() }]);
  const a = await press('#qDropShortsBtn');
  assert.ok(a.length, 'the Shorts chip answered: ' + JSON.stringify(a));
  assert.ok(!a.some(function (x) { return /No upcoming Short/.test(x); }),
    'the chip does not say there is no upcoming Short while a pinned Short is in the queue: ' + JSON.stringify(a));
  assert.ok(a.some(function (x) { return x.indexOf(PINNED_ONLY) >= 0; }),
    'it names the lock instead: ' + JSON.stringify(a));
  const aq = await queueNow();
  assert.deepEqual(aq, [{ id: 'aaaaaaaaaaa', pin: true }, { id: 'bbbbbbbbbbb', pin: false }],
    'and the locked row is still there, still locked: ' + JSON.stringify(aq));

  await seed([{ id: 'ccccccccccc', title: 'Pinned long', pin: true }, { id: 'ddddddddddd', title: 'A short' }],
    [{ id: 'ccccccccccc', dur: 2400, t: 0, ts: Date.now() }, { id: 'ddddddddddd', dur: 30, t: 0, ts: Date.now() }]);
  const b = await press('#qDropLongBtn');
  assert.ok(!b.some(function (x) { return /No upcoming video with a learned length over 30 minutes/.test(x); }),
    'the 30+ min chip does not say there is none while a pinned long video is in the queue: ' + JSON.stringify(b));
  assert.ok(b.some(function (x) { return x.indexOf(PINNED_ONLY) >= 0; }),
    'it names the lock too: ' + JSON.stringify(b));
  const bq = await queueNow();
  assert.deepEqual(bq, [{ id: 'ccccccccccc', pin: true }, { id: 'ddddddddddd', pin: false }],
    'and the locked long video is still there: ' + JSON.stringify(bq));

  await seed([{ id: 'eeeeeeeeeee', title: 'A short' }, { id: 'fffffffffff', title: 'A long one' }],
    [{ id: 'eeeeeeeeeee', dur: 30, t: 0, ts: Date.now() }, { id: 'fffffffffff', dur: 2400, t: 0, ts: Date.now() }]);
  const c = await press('#qDropShortsBtn');
  assert.ok(c.some(function (x) { return /Queue trimmed: Shorts removed 1/.test(x); }),
    'an unpinned Short is still dropped and counted: ' + JSON.stringify(c));
  const cq = await queueNow();
  assert.deepEqual(cq, [{ id: 'fffffffffff', pin: false }],
    'and only the Long is left: ' + JSON.stringify(cq));

  const twelve = [];
  for (let i = 0; i < 12; i++) twelve.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Row ' + i, pin: i >= 10 });
  await seed(twelve, twelve.map(function (x) { return { id: x.id, dur: 120, t: 0, ts: Date.now() }; }));
  const d = await press('#qKeepBtn');
  assert.ok(d.some(function (x) { return x.indexOf('Only pinned videos past the kept ten - pinned rows stay.') >= 0; }),
    'Keep next 10 still names the lock with its own sentence when the rows past the kept ten are pinned: ' + JSON.stringify(d));
  const dq = await queueNow();
  assert.equal(dq.length, 12, 'and nothing was cut, because everything it would have cut is locked: ' + JSON.stringify(dq));

  console.log('PASS the queue drop chips name the lock instead of an empty list');
}).catch(e => { console.error('FAIL ' + e.message); process.exit(1); });
