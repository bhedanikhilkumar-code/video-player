// Round 9031: the two share cards counted the same run of days two ways. The month card reads the
// panel's stats object, which pruneDays() trims to the kept window, so a run that reaches the
// oldest kept day reads "at least 100 days watched in a row". The week card parses localStorage
// itself, where the older days are still sitting until the next save, so the same run read "at
// least 120 days". One picture told a friend 120 and the other 100, and the 120 would fall to 100
// after a reload - a number that changes when nothing was watched.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const day = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return dk(d); };
  await p.clock.install({ time: new Date(at) });
  const days = {}; let total = 0;
  for (let i = 0; i < 120; i++) { days[day(i)] = 900; total += 900; }
  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total, plays: 12, firstDay: day(119), days, hours: { 20: 3600 }, videos: { aaaaaaaaaaa: { secs: 3600, plays: 12, title: 'Alpha' } } });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(700);

  const card = async (id) => {
    await p.evaluate(() => {
      window.__texts = [];
      const P = CanvasRenderingContext2D.prototype, of = P.fillText;
      if (!P.__patched) { P.fillText = function (t) { window.__texts.push(String(t)); return of.apply(this, arguments); }; P.__patched = true; }
    });
    await p.evaluate((i) => document.getElementById(i).click(), id);
    await p.waitForTimeout(600);
    return p.evaluate(() => window.__texts.filter((t) => /in a row/.test(t)));
  };

  const month = await card('monthCardBtn294');
  const week = await card('weekCardBtn');
  assert.equal(month.length, 1, 'the month card draws its run-of-days line, got ' + JSON.stringify(month));
  assert.equal(week.length, 1, 'the week card draws its run-of-days line, got ' + JSON.stringify(week));
  assert.equal(week[0], month[0], 'both cards name the same run for the same device, got ' + JSON.stringify({ month: month[0], week: week[0] }));
  assert.match(month[0], /^at least 100 days watched in a row$/, 'a run that reaches the oldest kept day is a lower bound on the kept window, got ' + JSON.stringify(month[0]));

  console.log('PASS 9031: both cards name the same run, and it is the kept window');
});
