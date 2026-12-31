// Round 16305 (w2): the history size sets rows aside, and the list says "the whole list was cleared" when a save leaves it
// empty. Measured on the base at 390x844 with a size of 20, 20 rows saved today and 5 saved three days ago: the list drew the
// 20 and held the 5 back, the Today heading's own Clear this day chip carried only those 20 ids - and the press took all 25.
// The store went 25 -> 0, "Day removed from history." said so over five days that were never asked for, and the undo put back
// only the 20 the list had drawn. Round 16278 repaired the same reading for Clear today by saying so for the length of its own
// save; this chip never did.
//
// The pin carries the fix's own promise and the neighbour it broke: Clear this day takes its own day and leaves the rows the
// size set aside where they are (the older rows come back on the next open, under their own date), and Clear everything still
// empties the store of every row, the ones the list never drew included (round 16285's promise, held here so the flag this fix
// sets cannot quietly turn Clear everything into a partial clear).
// GUARD-BUDGET: 110 s - measured 85 s alone on this box: one boot, one Clear this day press, one reload, one Clear
// everything press (the two presses are waited out, not polled).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push({ id: 'tod' + String(i).padStart(8, '0'), title: 'Today ' + i, ts: now - i * 1000, done: i < 3, dur: 100 });
  for (let i = 0; i < 5; i++) rows.push({ id: 'old' + String(i).padStart(8, '0'), title: 'Older ' + i, ts: now - 3 * DAY - i * 1000, done: true, dur: 100 });
  const seed = () => p.evaluate((r) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: r, favs: [], queue: [], later: [] }));
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.histCap = 20; v.lang = 'en'; v.langPick360 = true; v.lowFxHinted = true;
    localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('vp-tour.v1', '1');
  }, rows);
  const store = () => p.evaluate(() => {
    let h = [];
    try { h = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []; } catch (e) {}
    return h.map((x) => x.id);
  });
  const list = () => p.evaluate(() => ({
    drawn: [...document.querySelectorAll('#histList .lib-item')].map((li) => li.getAttribute('data-vid')),
    headings: [...document.querySelectorAll('#histList .hist-day')].map((h) => {
      const sp = h.querySelector('span');
      const x = h.querySelector('.hist-day-x');
      return { label: sp ? (sp.textContent || '').trim() : '', ids: x && x._ids ? x._ids.slice() : [] };
    }),
    said: (document.getElementById('libListMsg') || {}).textContent || ''
  }));
  const todayIds = rows.filter((r) => r.id.indexOf('tod') === 0).map((r) => r.id);
  const olderIds = rows.filter((r) => r.id.indexOf('old') === 0).map((r) => r.id);

  await seed();
  await boot();
  await p.waitForTimeout(2500);

  // premise: the size holds 5 rows back, so the one heading's chip is that day's 20 ids and not the store's 25
  const before = await list();
  assert.deepEqual(await store(), todayIds.concat(olderIds), 'premise: the store holds 25 history rows');
  assert.equal(before.drawn.length, 20, 'premise: the list drew 20 of them, it drew ' + before.drawn.length);
  assert.equal(before.headings.length, 1, 'premise: the 20 drawn rows are one day, the list drew ' + before.headings.length + ' heading(s)');
  assert.equal(before.headings[0].label, 'Today', 'premise: that day is Today, the heading said "' + before.headings[0].label + '"');
  assert.deepEqual(before.headings[0].ids, todayIds, 'premise: the Today chip carries the 20 ids the list drew');

  // the promise: Clear this day takes its own day, and the rows the size set aside stay in the store
  await p.evaluate(() => { const b = document.querySelector('#histList .hist-day .hist-day-x'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const kept = await store();
  assert.deepEqual(kept, olderIds,
    'Clear this day takes only its own day: the store kept ' + kept.length + ' row(s) (' + kept.join(',') + '), and the 5 rows the size set aside were the ones to keep');
  const after = await list();
  assert.deepEqual(after.drawn.slice().sort(), olderIds.slice().sort(),
    'and the list drew the 5 rows the size had set aside, it drew ' + after.drawn.length + ' row(s) (' + after.drawn.join(',') + ')');
  assert.equal(after.headings.length, 1, 'the five are one day, the list drew ' + after.headings.length + ' heading(s)');
  assert.notEqual(after.headings[0].label, 'Today', 'and that day is not Today, the heading said "' + after.headings[0].label + '"');

  // and the older rows are not lost: the next open draws them, under their own date rather than under Today
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const reopened = await list();
  assert.deepEqual(await store(), olderIds, 'the rows the size set aside are still there after the press and a reload');
  assert.deepEqual(reopened.drawn.slice().sort(), olderIds.slice().sort(),
    'and the next open draws them, it drew ' + reopened.drawn.length + ' row(s)');
  assert.equal(reopened.headings.length, 1, 'the five are one day, the list drew ' + reopened.headings.length + ' heading(s)');
  assert.notEqual(reopened.headings[0].label, 'Today', 'and that day is not Today, the heading said "' + reopened.headings[0].label + '"');

  // the neighbour: Clear everything still takes every row, including the ones this list never drew
  await p.evaluate(() => { const b = document.getElementById('clearHistBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const said = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return 'no dialog';
    const b = [...bg.querySelectorAll('button')].find((x) => /^(Clear|हटाएं)$/i.test((x.textContent || '').trim()));
    if (!b) return 'no confirm button';
    b.click();
    return (b.textContent || '').trim();
  });
  assert.notEqual(said, 'no dialog', 'premise: Clear everything asks first, and the dialog was not there');
  await p.waitForTimeout(1500);
  const emptied = await store();
  assert.equal(emptied.length, 0, 'Clear everything still empties the store, it kept ' + emptied.length + ' row(s) (' + emptied.join(',') + ')');

  console.log('PASS Clear this day takes its own 20 and leaves the 5 rows the size set aside in the store, the next open draws them under their own date, and Clear everything still empties the store');
});
