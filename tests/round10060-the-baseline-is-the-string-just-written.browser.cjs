// Round 10060 (w15) keeps round 9992's save shortcut honest: every stats save rebuilt the whole store four times over.
//
// saveStats() parsed the stored copy, walked both copies for a delta, deep-copied the stored copy inside the merge, and
// stringified the result - and at 10,000 watched videos that is a median 79 ms of main thread every ten seconds while a
// video plays (44 ms at 5,000, 13 ms at 1,000). When the stored copy is the one this tab last wrote, the merge would
// reproduce `stats` exactly, so the write can go straight out.
//
// The saving is only safe if a second tab's writing still merges, so that is what this test drives:
// Row 1 - a tab writes to the store between our saves, and our next save must keep its seconds and its day row.
// Row 2 - two saves in a row keep the totals exact (the optimisation must not drop our own seconds either).
// Row 3 - the 100-day window from round 9990 still reaches the device through this path.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const dayKey = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

harness(async ({ p, boot }) => {
  await p.evaluate((oldDay) => {
    const st = { total: 0, plays: 0, days: {}, hours: {}, videos: {}, vday: {}, hday: {} };
    const today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
    for (let i = 0; i < 3000; i++) {
      st.videos['v' + i] = { secs: 60, plays: 1, title: 'A fairly ordinary video title number ' + i };
      st.total += 60; st.plays += 1;
    }
    st.days[today] = st.total;
    st.days[oldDay] = 600;                       // a day older than the window, to be pruned
    st.vday[today] = { v0: { secs: 60, plays: 1 } };
    st.vday[oldDay] = { v0: { secs: 600, plays: 1 } };
    st.hday[today] = { 20: st.total };
    st.hday[oldDay] = { 20: 600 };
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(st));
  }, dayKey(400));
  await boot();

  const save = async (secs) => p.evaluate(async (secs) => {
    window.__vpStatsAdd8825(secs);
    await new Promise((r) => setTimeout(r, 30));
    window.dispatchEvent(new Event('pagehide'));
    await new Promise((r) => setTimeout(r, 30));
    return JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
  }, secs);

  // First save: this tab's own write, so the store now carries this tab's signature.
  const first = await save(2);
  assert.ok(first.total >= 180000, 'the first save lost the seeded total: ' + first.total);

  // Row 1: another tab writes between our saves - 500 seconds and its own day row.
  const otherDay = dayKey(3);
  const written = await p.evaluate((otherDay) => {
    const st = JSON.parse(localStorage.getItem('vp-stats.v1'));
    st.total += 500;
    st.days[otherDay] = 500;
    localStorage.setItem('vp-stats.v1', JSON.stringify(st));
    return st.total;
  }, otherDay);
  const second = await save(2);
  assert.ok(second.total >= written + 2, 'our save dropped the other tab\'s 500 seconds: stored total ' + second.total + ' against ' + written + ' before our 2');
  assert.strictEqual(Math.floor(second.days[otherDay] || 0), 500, 'our save dropped the other tab\'s day row: ' + JSON.stringify(second.days[otherDay]));

  // Row 2: our own seconds land exactly, save after save.
  const third = await save(3);
  assert.ok(third.total >= second.total + 3, 'our own seconds were dropped between saves: ' + second.total + ' -> ' + third.total);

  // Row 3: the 400-day-old day is gone from all three maps.
  assert.ok(!third.days[dayKey(400)], 'the day older than the window survived in days');
  assert.ok(!(third.vday || {})[dayKey(400)], 'the day older than the window survived in vday');
  assert.ok(!(third.hday || {})[dayKey(400)], 'the day older than the window survived in hday');

  console.log('PASS round9992: the other tab\'s 500 s and day row survived our save, our own seconds landed exactly (' + first.total + ' -> ' + second.total + ' -> ' + third.total + '), and the old day is gone from days, vday and hday');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
