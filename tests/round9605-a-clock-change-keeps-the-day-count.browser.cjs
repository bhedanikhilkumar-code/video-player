// Round 9605: the panel's day maths has to survive a day that is 23 or 25 hours long, and until now no
// test in the suite could exercise one - the shared harness created its browser context without a
// timezone, so every script ran in whatever zone the machine has. This pins a clock change in both
// directions through the harness's new VP_TEST_TZ option, and it is the case round 7625 fixed: a 100-day
// cut built with 24-hour steps landed a day early after a change, which made the "in the last 100 days"
// note vanish for a device tracking exactly one day past the window. The seed below sits exactly on the
// cut, so that bug would show as a note that should not be there or a count that is not 100.
process.env.VP_TEST_TZ = 'America/New_York';
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  const read = async (iso, label) => {
    const at = new Date(iso);                        // 09:00 in New York, so the UTC date is the local date
    await p.clock.install({ time: at });
    const back = (off) => { const d = new Date(at); d.setDate(d.getDate() - off); return d; };
    const days = {};
    for (let i = 0; i < 100; i++) days[dk(back(i))] = 600;
    const total = Object.values(days).reduce((a, b) => a + b, 0);
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [] }));
    }, { total, plays: 3, firstDay: dk(back(99)), days, hours: { 20: 3000 }, videos: { aaaaaaaaaaa: { secs: 600, plays: 3, title: 'A' } } });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    const out = await p.evaluate(() => {
      const t = (id) => { const e = document.getElementById(id); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
      return { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, today: t('statsToday'), total: t('statsTotal'), since: t('statsSince'), avg: t('statsAvg'), insight: t('statsInsight') };
    });
    assert.equal(out.tz, 'America/New_York', label + ': the page runs in the zone the harness was asked for, got ' + out.tz);
    assert.match(out.today, /Today: 10 min/, label + ': today is the day the clock was installed on, got ' + JSON.stringify(out.today));
    assert.match(out.total, /16 hr 40 min/, label + ': the hundred days add to 60000 s, got ' + JSON.stringify(out.total));
    assert.match(out.since, /100 days with watching/, label + ': every one of the hundred calendar days is counted once, got ' + JSON.stringify(out.since));
    assert.match(out.avg, /100 days since/, label + ': the span is a hundred days, got ' + JSON.stringify(out.avg));
    assert.equal(out.insight.indexOf('in the last 100 days'), -1, label + ': the window note stays off when the first day sits exactly on the cut, got ' + JSON.stringify(out.insight));
    return out;
  };

  // Nov 8 2027: the day after the clocks went back, so one of the hundred days was 25 hours long.
  const fall = await read('2027-11-08T14:00:00Z', 'the day after the clocks went back');
  // Mar 15 2027: the day after they went forward, so one of them was 23 hours long.
  const spring = await read('2027-03-15T13:00:00Z', 'the day after the clocks went forward');

  console.log('PASS 9605: a hundred calendar days survive a 25-hour and a 23-hour day (' + JSON.stringify({ fall: fall.since, spring: spring.since }) + ')');
});
