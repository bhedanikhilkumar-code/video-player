const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // A rolling seven days and the calendar week cover different days, and which days those are moves
  // with the weekday: this test used to seed "today, three days back and six days back", which only
  // splits the two windows the way its assertions expect on a Friday. The days are placed against
  // this week's Monday now and the expected figures are counted from the same dates, so the case
  // holds on every day of the week.
  const monday = new Date(); monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const sundayBefore = new Date(monday.getTime() - 86400000);
  const days = { [ago(0)]: 600, [dk(monday)]: 600, [dk(sundayBefore)]: 600, [ago(8)]: 9000 };
  const total = 10800;
  const within = (from, to) => Object.keys(days).filter((k) => k >= dk(from) && k <= dk(to)).reduce((a, k) => a + days[k], 0);
  const rollingSecs = within(new Date(Date.now() - 6 * 86400000), new Date());
  const weekSecs = within(monday, new Date());
  const mins = (s2) => (s2 % 60 === 0 ? (s2 / 60) + ' min' : (s2 / 60).toFixed(1) + ' min');
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { total, plays: 4, videos: { dQw4w9WgXcQ: { secs: total, plays: 4, title: 'Test video' } }, days, hours: { 21: total } });
  await p.setViewportSize({ width: 390, height: 900 });
  await boot();
  const out = await p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const b = document.getElementById('weekCardBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 800));
    const week = (document.getElementById('statsWeek') || {}).textContent.replace(/\s+/g, ' ').trim();
    return { seen: seen.slice(), week };
  });

  // Round 7531: the week card printed "watched this week" over a rolling seven days while the app's
  // "This week" line, the weekly goal and the week comparison all count the calendar week from
  // Monday. On a Friday the picture added last weekend and read higher than the card beside it, under
  // the same words. The month card already names its window; the week card names its own now.
  console.log('week card: expected rolling 7 days ' + mins(rollingSecs) + ', calendar week ' + mins(weekSecs) + ' | app line beside it "' + out.week + '"');
  console.log('week card drew: ' + JSON.stringify(out.seen));
  assert.ok(out.seen.length > 3, 'the week card drew text, got ' + out.seen.length + ' lines');
  assert.equal(out.seen.filter((l) => /watched this week/.test(l)).length, 0, 'the week card no longer claims "this week", got ' + JSON.stringify(out.seen.filter((l) => /week/.test(l))));
  assert.equal(out.seen.filter((l) => /watched in the last 7 days/.test(l)).length, 1, 'the week card names its own seven days, got ' + JSON.stringify(out.seen.filter((l) => /last 7/.test(l))));
  assert.ok(out.seen.includes(mins(rollingSecs)), 'the picture counts the rolling seven days (' + mins(rollingSecs) + '), got ' + JSON.stringify(out.seen.filter((l) => /min/.test(l))));
  assert.ok(out.week.indexOf('This week: ' + mins(weekSecs)) === 0, 'sanity: the app line beside it counts the calendar week (' + mins(weekSecs) + '), got ' + JSON.stringify(out.week));

  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} })); });
  await boot();
  const hi = await p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const b = document.getElementById('weekCardBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 800));
    return seen.slice();
  });
  const hiLine = hi.filter((l) => /\u092a\u093f\u091b\u0932\u0947 7 \u0926\u093f\u0928\u094b\u0902/.test(l));
  console.log('hi week window line: ' + JSON.stringify(hiLine));
  assert.equal(hiLine.length, 1, 'the Hindi week card says the window in Hindi, got ' + JSON.stringify(hi.filter((l) => /7/.test(l))));
});
