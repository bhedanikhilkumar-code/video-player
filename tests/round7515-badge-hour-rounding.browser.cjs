const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const day = (n) => dk(new Date(now.getTime() - n * 86400000));
  const run = async (stats) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, stats);
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    return p.evaluate(() => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const out = { badges: {} };
      ['statsTotal', 'statsToday'].forEach((id) => { const e = document.getElementById(id); if (e) out[id] = e.textContent.replace(/\s+/g, ' ').trim(); });
      [].slice.call(document.querySelectorAll('#badges .badge-chip')).forEach((c) => {
        const label = c.querySelector('span:last-child');
        out.badges[(label ? label.textContent : c.textContent).replace(/\s+/g, ' ').trim()] = /(^|\s)on(\s|$)/.test(c.className);
      });
      return out;
    });
  };
  // Round 7515: a badge and the line beside it have to agree about the same number. Round 9043 made
  // the panel's lines floor their minutes - a day of 59:31 reads "59 min", not "1 hr" - so this test
  // checks the agreement at the boundary the other way round: the line stays under the hour and the
  // badge stays locked, and the hour is claimed only once it has been watched.
  const under = await run({ total: 3570, plays: 2, days: { [day(0)]: 3570 }, videos: { aaaaaaaaaaa: { secs: 3570, plays: 2, title: 'A' } }, hours: { 21: 3570 } });
  console.log('under the hour: "' + under.statsTotal + '" | One hour badge on=' + under.badges['One hour']);
  assert.equal(under.statsTotal, '59 min watched \u00b7 2 YouTube plays \u00b7 1 YouTube video', 'a total under the hour reads in minutes, got ' + JSON.stringify(under.statsTotal));
  assert.equal(under.badges['One hour'], false, 'and the One hour badge stays locked beside it, got ' + JSON.stringify(under.badges));

  const hour = await run({ total: 3600, plays: 2, days: { [day(0)]: 3600 }, videos: { aaaaaaaaaaa: { secs: 3600, plays: 2, title: 'A' } }, hours: { 21: 3600 } });
  console.log('one hour: "' + hour.statsTotal + '" | One hour badge on=' + hour.badges['One hour']);
  assert.equal(hour.statsTotal, '1 hr watched \u00b7 2 YouTube plays \u00b7 1 YouTube video', 'the hour is stated once it is watched, got ' + JSON.stringify(hour.statsTotal));
  assert.equal(hour.badges['One hour'], true, 'and the One hour badge agrees with the line, got ' + JSON.stringify(hour.badges));

  const tenUnder = await run({ total: 35970, plays: 2, days: { [day(0)]: 35970 }, videos: { aaaaaaaaaaa: { secs: 35970, plays: 2, title: 'A' } }, hours: { 21: 35970 } });
  console.log('ten hours less 30 s: "' + tenUnder.statsTotal + '" | Ten hours badge on=' + tenUnder.badges['Ten hours']);
  assert.equal(tenUnder.statsTotal, '9 hr 59 min watched \u00b7 2 YouTube plays \u00b7 1 YouTube video', 'ten hours less thirty seconds reads 9 hr 59 min, got ' + JSON.stringify(tenUnder.statsTotal));
  assert.equal(tenUnder.badges['Ten hours'], false, 'and the Ten hours badge stays locked beside it, got ' + JSON.stringify(tenUnder.badges));

  const ten = await run({ total: 36000, plays: 2, days: { [day(0)]: 36000 }, videos: { aaaaaaaaaaa: { secs: 36000, plays: 2, title: 'A' } }, hours: { 21: 36000 } });
  console.log('ten hours: "' + ten.statsTotal + '" | Ten hours badge on=' + ten.badges['Ten hours']);
  assert.equal(ten.statsTotal, '10 hr watched \u00b7 2 YouTube plays \u00b7 1 YouTube video', 'the totals line states ten hours, got ' + JSON.stringify(ten.statsTotal));
  assert.equal(ten.badges['Ten hours'], true, 'the Ten hours badge agrees with the line that says 10 hr, got ' + JSON.stringify(ten.badges));

  const shortDay = await run({ total: 20000, plays: 2, days: { [day(0)]: 10770, [day(1)]: 9230 }, videos: { aaaaaaaaaaa: { secs: 20000, plays: 2, title: 'A' } }, hours: { 21: 20000 } });
  console.log('day under three hours: "' + shortDay.statsToday + '" | Marathon day badge on=' + shortDay.badges['Marathon day']);
  assert.equal(shortDay.statsToday, 'Today: 2 hr 59 min', 'a day under three hours stays at 2 hr 59 min, got ' + JSON.stringify(shortDay.statsToday));
  assert.equal(shortDay.badges['Marathon day'], false, 'and the Marathon day badge stays locked, got ' + JSON.stringify(shortDay.badges));

  const marathon = await run({ total: 20030, plays: 2, days: { [day(0)]: 10800, [day(1)]: 9230 }, videos: { aaaaaaaaaaa: { secs: 20030, plays: 2, title: 'A' } }, hours: { 21: 20030 } });
  console.log('three-hour day: "' + marathon.statsToday + '" | Marathon day badge on=' + marathon.badges['Marathon day']);
  assert.equal(marathon.statsToday, 'Today: 3 hr', 'a day of three hours reads as three hours, got ' + JSON.stringify(marathon.statsToday));
  assert.equal(marathon.badges['Marathon day'], true, 'and the Marathon day badge is earned, got ' + JSON.stringify(marathon.badges));
});
