// Round 9032: the stats card has several readers of the same stored days - the total, this week,
// this month, the like-for-like month comparison, last month, the since count and the daily
// average - and eight of this lane's last nine reds were one reader moving while the others stayed
// put. This guard seeds one fixture and asserts the figures reconcile with each other and with the
// days they claim to count. It asserts arithmetic, not wording: a label can change without touching
// this test, but a reader that starts counting different days cannot.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00'; // a Saturday, so the week and the like-for-like comparison both have a part week to get wrong
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const days = {};
  for (let i = 0; i < 96; i++) days[dk(back(i))] = i === 3 ? 0.4 : (i % 5 === 0 ? 3600 : 600);
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  const hours = { 8: 1200, 9: 1200, 20: 3000 };
  const sumWhere = (fn) => Object.keys(days).filter(fn).reduce((a, k) => a + days[k], 0);
  const wholeDays = Object.keys(days).filter((k) => Math.floor(days[k]) > 0).length;

  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total, plays: 9, firstDay: dk(back(95)), days, hours, videos: { aaaaaaaaaaa: { secs: 6000, plays: 9, title: 'Alpha' } } });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(900);

  const lines = await p.evaluate(() => {
    const t = (id) => { const e = document.getElementById(id); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    return { total: t('statsTotal'), week: t('statsWeek'), month: t('statsMonth'), cmp: t('statsMonthCmp'), last: t('statsLastMonth'), since: t('statsSince'), avg: t('statsAvg') };
  });

  // "32 hr 30 min" / "10 min" / "1 hr" -> seconds, so the guard never depends on how a figure is worded.
  const secs = (text) => {
    const h = /(\d+)\s*hr/.exec(text), m = /(\d+)\s*min/.exec(text), s = /(\d+)\s*sec/.exec(text);
    assert.ok(h || m || s, 'a duration is printed in ' + JSON.stringify(text));
    return (h ? Number(h[1]) * 3600 : 0) + (m ? Number(m[1]) * 60 : 0) + (s ? Number(s[1]) : 0);
  };
  // The printed minutes round, so a pair reconciles when it is within one rounding step of the seed.
  const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 60, what + ': printed ' + got + ' s, the days it names come to ' + Math.round(want) + ' s');

  const thisMonth = (k) => k.slice(0, 7) === '2027-05';
  const lastMonth = (k) => k.slice(0, 7) === '2027-04';
  const aprilFirstHalf = (k) => lastMonth(k) && Number(k.slice(8, 10)) <= 15;
  const thisWeek = (k) => { const d = new Date(k + 'T00:00:00'); return d >= back(5); };   // Monday May 10 .. Saturday May 15
  const lastWeekSameDays = (k) => { const d = new Date(k + 'T00:00:00'); return d >= back(11) && d <= back(6); };

  near(secs(lines.total), total, 'the total line against every day in the window');
  near(secs(lines.week), sumWhere(thisWeek), 'this week against Monday to today');
  near(secs(lines.month), sumWhere(thisMonth), 'this month against the days of May');
  near(secs(lines.cmp), sumWhere(aprilFirstHalf), 'the month comparison against the same days of April');
  near(secs(lines.last), sumWhere(lastMonth), 'last month against the days of April');
  near(secs(lines.avg), total / 96, 'the daily average against the total over the days it names');

  const sinceN = /(\d+)\s+days with watching/.exec(lines.since);
  assert.ok(sinceN, 'the since line counts its days, got ' + JSON.stringify(lines.since));
  assert.equal(Number(sinceN[1]), wholeDays, 'the since count against the days holding a whole second');

  const pct = /(-?\d+)%/.exec(lines.cmp);
  assert.ok(pct, 'the month comparison prints a percentage, got ' + JSON.stringify(lines.cmp));
  const cmpWant = Math.round((sumWhere(thisMonth) - sumWhere(aprilFirstHalf)) / sumWhere(aprilFirstHalf) * 100);
  assert.equal(Number(pct[1]), cmpWant, 'the month comparison percentage against the same days of both months');

  const wk = /(-?\d+)%/.exec(lines.week);
  assert.ok(wk, 'this week compares with last week, got ' + JSON.stringify(lines.week));
  const wkWant = Math.round((sumWhere(thisWeek) - sumWhere(lastWeekSameDays)) / sumWhere(lastWeekSameDays) * 100);
  assert.equal(Number(wk[1]), wkWant, 'this week\'s comparison against the same days of last week, not a full seven');

  console.log('PASS 9032: every reader on the stats card counts the days its own line names (' + JSON.stringify({ total: lines.total, week: lines.week, month: lines.month, cmp: lines.cmp }) + ')');
});
