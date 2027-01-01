// Round 9043: the card printed the same day two ways. A day of 3571 s (59:31) read "1 hr" on the
// Today and Yesterday lines, because the duration formatter rounded minutes up and carried into the
// hour, while the goal line under it read "59 min" because round 8528 had made that line floor. Two
// lines on one screen disagreeing about one day is worse than either convention alone, and a panel
// whose job is to report how long you watched should not claim an hour you have not finished.
//
// The day figures floor now, and every total that goes through the same formatter floors with them -
// the card's own lines, the today chip, the insights line and both share cards. The goal line keeps
// round 8528's floor exactly as it was.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const read = async (todaySecs, goalMin) => {
    const days = {}; days[dk(back(0))] = todaySecs; days[dk(back(1))] = todaySecs; days[dk(back(2))] = 600;
    const total = Object.values(days).reduce((a, b) => a + b, 0);
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: s.goalMin }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 3, firstDay: s.firstDay, days: s.days, hours: { 20: 600 }, videos: { aaaaaaaaaaa: { secs: s.total, plays: 3, title: 'Alpha' } } }));
    }, { days, total, goalMin, firstDay: dk(back(2)) });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const t = (id) => { const e = document.getElementById(id); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
      return { today: t('statsToday'), yest: t('statsYest'), goal: t('goalStatus'), week: t('statsWeek'), total: t('statsTotal'), chip: (document.getElementById('todayChip') || {}).textContent || '' };
    });
  };

  // The case a person actually meets: 59:31 of watching against a one hour goal.
  const short = await read(3571, 60);
  assert.match(short.today, /59 min/, 'the day line says 59 min, not 1 hr, got ' + JSON.stringify(short.today));
  assert.ok(!/1 hr/.test(short.today), 'and never claims the hour it has not finished, got ' + JSON.stringify(short.today));
  assert.match(short.yest, /59 min/, 'the yesterday line reads the same way, got ' + JSON.stringify(short.yest));
  assert.match(short.goal, /59 min \/ 1 hr \(99%\)/, 'and the goal line beside it agrees, got ' + JSON.stringify(short.goal));
  assert.match(short.chip, /59 min/, 'the today chip floors with them, got ' + JSON.stringify(short.chip));
  assert.ok(!/Goal reached/.test(short.goal), 'a day short of the goal is not called reached');

  // A day that has finished its hour still reads as one.
  const full = await read(3600, 60);
  assert.match(full.today, /^Today: 1 hr$/, 'a whole hour reads as an hour, got ' + JSON.stringify(full.today));
  assert.match(full.goal, /1 hr \/ 1 hr \(100%\)/, 'and the goal is met, got ' + JSON.stringify(full.goal));

  // The minutes under the hour floor everywhere the same formatter is used.
  const under = await read(3599, 60);
  assert.match(under.today, /59 min/, 'one second short reads 59 min, got ' + JSON.stringify(under.today));
  // 3599 + 3599 + 600 = 7798 s: 2 hr 9 min 58 s, which rounds to 2 hr 10 min and floors to 2 hr 9 min.
  assert.match(under.week, /2 hr 9 min/, 'the week total floors with them, got ' + JSON.stringify(under.week));

  console.log('PASS 9043: a day never claims an hour it has not finished, on any line');
});
