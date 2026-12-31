// GUARD-BUDGET: 110 s - measured 60 s alone on this box 2026-12-30 (one boot, one day press, one reload, one Clear everything).
// Round 16403 (w2): the pin for the day chip and the clear chip, the pair the set-aside fixes (16285, 16305, 16338) came out of.
// Measured on the base at 390x844 with the size at 200, so every row is drawn: 20 rows saved today and 5 saved three days old
// give two headings, "Today" (20 ids) and the older date (5 ids); Clear this day on Today takes its 20, leaves the 5, and the
// next open draws them under their own date. Clear everything then takes the store to nothing.
//
// Nothing in the app changes in this round: it is the guard that holds the promise, so a later change to either chip has to
// say what it did to the other one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push({ id: 'tod' + String(i).padStart(8, '0'), title: 'Today ' + i, ts: now - i * 1000, done: i < 3, dur: 100 });
  for (let i = 0; i < 5; i++) rows.push({ id: 'old' + String(i).padStart(8, '0'), title: 'Older ' + i, ts: now - 3 * DAY - i * 1000, done: true, dur: 100 });
  const todayIds = rows.filter((r) => r.id.indexOf('tod') === 0).map((r) => r.id);
  const olderIds = rows.filter((r) => r.id.indexOf('old') === 0).map((r) => r.id);
  const state = () => p.evaluate(() => {
    let store = [];
    try { store = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((x) => x.id); } catch (e) {}
    const heads = [...document.querySelectorAll('#histList .hist-day')].map((h) => {
      const sp = h.querySelector('span');
      const x = h.querySelector('.hist-day-x');
      return { label: sp ? (sp.textContent || '').trim() : '', ids: x && x._ids ? x._ids.slice() : [] };
    });
    return { store, heads, drawn: [...document.querySelectorAll('#histList .lib-item')].map((li) => li.getAttribute('data-vid')) };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate((r) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: r, favs: [], queue: [], later: [] }));
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.histCap395 = 200; v.lang = 'en'; v.langPick360 = true; v.lowFxHinted = true;
    localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('vp-tour.v1', '1');
  }, rows);
  await boot();
  await p.waitForTimeout(2500);

  const before = await state();
  assert.equal(before.store.length, 25, 'premise: the store holds 25 history rows, it held ' + before.store.length);
  assert.equal(before.heads.length, 2, 'premise: two days are drawn, the list drew ' + before.heads.length + ' heading(s)');
  assert.equal(before.heads[0].label, 'Today', 'premise: the first heading is Today, it said "' + before.heads[0].label + '"');
  assert.deepEqual(before.heads[0].ids, todayIds, "premise: Today's chip carries the 20 rows of its own day");
  assert.deepEqual(before.heads[1].ids, olderIds, "premise: the older heading's chip carries its own 5");

  // the promise: one day goes, the other stays - and the next open still draws it
  await p.evaluate(() => { const b = document.querySelector('#histList .hist-day .hist-day-x'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const after = await state();
  assert.deepEqual(after.store.slice().sort(), olderIds.slice().sort(),
    'Clear this day takes its own day: the store kept ' + after.store.length + ' row(s) (' + after.store.join(',') + ')');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2400);
  const reopened = await state();
  assert.deepEqual(reopened.drawn.slice().sort(), olderIds.slice().sort(), 'and the next open draws the other day, it drew ' + reopened.drawn.length + ' row(s)');
  assert.equal(reopened.heads.length, 1, 'the five are one day, the list drew ' + reopened.heads.length + ' heading(s)');
  assert.notEqual(reopened.heads[0].label, 'Today', 'and that day is not Today, the heading said "' + reopened.heads[0].label + '"');

  // the neighbour: Clear everything still takes the store to nothing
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
  await p.waitForTimeout(1600);
  const emptied = await state();
  assert.equal(emptied.store.length, 0, 'Clear everything takes the store to nothing, it kept ' + emptied.store.length + ' row(s)');
  assert.equal(emptied.drawn.length, 0, 'and the list is empty, it drew ' + emptied.drawn.length + ' row(s)');

  console.log('PASS clear-this-day-leaves-the-other-day: with both days drawn the day chip takes its own 20 and the next open draws the other 5 under their own date, and Clear everything then takes the store to nothing');
});
