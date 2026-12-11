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
  // Round 7515: the panel's own lines round the minutes up and carry 60 of them into the hour, so
  // 3570 s already reads "1 hr". The badge used the raw total and stayed locked beside that line.
  const hour = await run({ total: 3570, plays: 2, days: { [day(0)]: 3570 }, videos: { aaaaaaaaaaa: { secs: 3570, plays: 2, title: 'A' } }, hours: { 21: 3570 } });
  assert.equal(hour.statsTotal, '1 hr watched \u00b7 2 plays \u00b7 1 video', 'the totals line states the hour, got ' + JSON.stringify(hour.statsTotal));
  assert.equal(hour.badges['One hour'], true, 'the One hour badge must agree with the line that says 1 hr, got ' + JSON.stringify(hour.badges));

  // Under that boundary the line still reads minutes, and the badge stays locked.
  const under = await run({ total: 3569, plays: 2, days: { [day(0)]: 3569 }, videos: { aaaaaaaaaaa: { secs: 3569, plays: 2, title: 'A' } }, hours: { 21: 3569 } });
  assert.equal(under.statsTotal, '59 min watched \u00b7 2 plays \u00b7 1 video', 'under the boundary the line stays in minutes, got ' + JSON.stringify(under.statsTotal));
  assert.equal(under.badges['One hour'], false, 'a line that says 59 min must not earn the One hour badge, got ' + JSON.stringify(under.badges));

  // Ten hours, same rule, and the same day must also carry the marathon badge it now reads as 3 hr.
  const ten = await run({ total: 35970, plays: 2, days: { [day(0)]: 35970 }, videos: { aaaaaaaaaaa: { secs: 35970, plays: 2, title: 'A' } }, hours: { 21: 35970 } });
  assert.equal(ten.statsTotal, '10 hr watched \u00b7 2 plays \u00b7 1 video', 'the totals line states ten hours, got ' + JSON.stringify(ten.statsTotal));
  assert.equal(ten.badges['Ten hours'], true, 'the Ten hours badge must agree with the line that says 10 hr, got ' + JSON.stringify(ten.badges));

  // A day of 10770 s reads "3 hr" on the Today line, so the marathon day badge has to be earned.
  const marathon = await run({ total: 20000, plays: 2, days: { [day(0)]: 10770, [day(1)]: 9230 }, videos: { aaaaaaaaaaa: { secs: 20000, plays: 2, title: 'A' } }, hours: { 21: 20000 } });
  assert.equal(marathon.statsToday, 'Today: 3 hr', 'the Today line states three hours, got ' + JSON.stringify(marathon.statsToday));
  assert.equal(marathon.badges['Marathon day'], true, 'the Marathon day badge must agree with a Today line that says 3 hr, got ' + JSON.stringify(marathon.badges));

  // And a day that still reads 2 hr 59 min does not earn it.
  const shortDay = await run({ total: 20000, plays: 2, days: { [day(0)]: 10769, [day(1)]: 9231 }, videos: { aaaaaaaaaaa: { secs: 20000, plays: 2, title: 'A' } }, hours: { 21: 20000 } });
  assert.equal(shortDay.statsToday, 'Today: 2 hr 59 min', 'under the boundary the Today line stays at 2 hr 59 min, got ' + JSON.stringify(shortDay.statsToday));
  assert.equal(shortDay.badges['Marathon day'], false, 'a Today line of 2 hr 59 min must not earn the Marathon day badge, got ' + JSON.stringify(shortDay.badges));
});
