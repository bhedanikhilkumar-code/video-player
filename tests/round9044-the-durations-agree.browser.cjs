// Round 9044: the panel prints a watch time in five places - the card's own lines, the today chip,
// the insights line, the week card and the month card - and four of them carry their own copy of the
// formatter rather than calling the app's. Round 9043 had to move all four by hand to make them
// floor, and nothing would have gone red if one of them had been missed. This guard feeds each
// reader a figure that sits just under a whole unit (59 min 31 s, 9 hr 59 min 31 s, 23 hr 59 min 31 s,
// and an average of 47 min 59 s), where flooring and rounding print different words, and asserts
// every reader prints the same figure the app's own formatter prints for the same seconds - and does
// not print the rounded one. A reader that starts rounding, or that drifts from the app's formatter,
// cannot pass. The badge helper (fmtWatchSeconds7515) returns seconds rather than text and is covered
// by round 7515's boundary assertions; the goal line is round 8528's floor and keeps its own test.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00'; // a Saturday
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  // Today holds 59 min 31 s. The seven days the week card draws hold 9 hr 59 min 31 s. The thirty
  // days the month card draws hold 23 hr 59 min 31 s. Every one of them is a second short of the
  // whole unit, so a rounding reader prints "1 hr", "10 hr", "24 hr" where a flooring one prints
  // "59 min", "9 hr 59 min", "23 hr 59 min".
  const days = {};
  days[dk(back(0))] = 3571;
  for (let i = 1; i <= 6; i++) days[dk(back(i))] = 5400;      // 6 x 5400 = 32400, with today = 35971 over the seven
  days[dk(back(29))] = 2198;                                   // the rest of the thirty-day window to 86371
  for (let i = 7; i <= 28; i++) days[dk(back(i))] = 2191;      // 22 x 2191 = 48202
  const todaySecs = 3571;
  const weekSecs = 35971;
  const monthSecs = 86371;
  const activeDays = Object.keys(days).length;                 // 30 days with watching inside the 100-day window
  const avgSecs = Math.floor(monthSecs / activeDays);          // 2879 s = 47 min 59 s

  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total: monthSecs, plays: 9, firstDay: dk(back(29)), days, hours: { 20: 3000 }, videos: { aaaaaaaaaaa: { secs: 6000, plays: 9, title: 'Alpha' } } });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(900);

  const lines = await p.evaluate(() => {
    const t = (id) => { const e = document.getElementById(id); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    return { today: t('statsToday'), total: t('statsTotal'), insight: t('statsInsight'), chip: t('todayChip') };
  });

  const draw = async (id) => {
    await p.evaluate(() => {
      window.__texts = [];
      const P = CanvasRenderingContext2D.prototype, of = P.fillText;
      if (!P.__patched) { P.fillText = function (t) { window.__texts.push(String(t)); return of.apply(this, arguments); }; P.__patched = true; }
    });
    await p.evaluate((i) => document.getElementById(i).click(), id);
    await p.waitForTimeout(600);
    return p.evaluate(() => window.__texts.slice());
  };
  const totalOf = (texts, marker) => {
    const i = texts.findIndex((t) => t.indexOf(marker) !== -1);
    assert.ok(i > 0, 'the card says "' + marker + '", got ' + JSON.stringify(texts.slice(0, 6)));
    return texts[i - 1];
  };

  const weekText = totalOf(await draw('weekCardBtn'), 'watched in the last 7 days');
  const monthText = totalOf(await draw('monthCardBtn294'), 'watched in the last 30 days');

  // The app's own formatter, as it is published for the rest of the page to call.
  const appFmt = await p.evaluate(() => {
    const f = window.__vpFmtWatch3488;
    if (typeof f !== 'function') return null;
    return { today: f(3571), week: f(35971), month: f(86371), avg: f(2879) };
  });
  assert.ok(appFmt, 'the app publishes its watch-time formatter for the page to call');

  // A reader agrees when it prints the app's own figure for its seconds.
  const agrees = (where, text, secs, want) => {
    assert.ok(text, where + ' prints a watch time, got ' + JSON.stringify(text));
    assert.ok(text.indexOf(want) !== -1, where + ' prints "' + want + '" for ' + secs + ' s, got ' + JSON.stringify(text));
  };

  // Round 9044: the rounded word for each fixture, written out, so the check above cannot quietly
  // compare a string with itself. 3571 -> "1 hr", 35971 -> "10 hr", 86371 -> "24 hr", 2879 -> "48 min".
  const andNot = (where, text, roundedWord) => assert.equal(text.indexOf(roundedWord), -1, where + ' does not print the rounded figure "' + roundedWord + '", got ' + JSON.stringify(text));

  agrees('the card\'s today line', lines.today, todaySecs, appFmt.today);
  andNot('the card\'s today line', lines.today, '1 hr');
  agrees('the today chip', lines.chip, todaySecs, appFmt.today);
  andNot('the today chip', lines.chip, '1 hr');
  agrees('the insights line', lines.insight, avgSecs, appFmt.avg);
  andNot('the insights line', lines.insight, '48 min');
  agrees('the lifetime line', lines.total, monthSecs, appFmt.month);
  andNot('the lifetime line', lines.total, '24 hr');
  agrees('the week card', weekText, weekSecs, appFmt.week);
  andNot('the week card', weekText, '10 hr');
  agrees('the month card', monthText, monthSecs, appFmt.month);
  andNot('the month card', monthText, '24 hr');

  console.log('PASS 9044: all five readers print the app\'s own figure, and none prints the rounded one (' + JSON.stringify({ today: lines.today, chip: lines.chip, insight: lines.insight, week: weekText, month: monthText }) + ')');
});
