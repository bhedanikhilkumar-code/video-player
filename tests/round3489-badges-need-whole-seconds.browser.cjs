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
      const out = {};
      [].slice.call(document.querySelectorAll('#badges .badge-chip')).forEach((c) => {
        const label = c.querySelector('span:last-child');
        out[(label ? label.textContent : c.textContent).replace(/\s+/g, ' ').trim()] = /(^|\s)on(\s|$)/.test(c.className);
      });
      return out;
    });
  };
  // Three days in a row, but the oldest of them holds only a fraction of a second, and the morning
  // hour holds only a fraction too - the calendar and the hours line treat both as empty.
  const thin = await run({ total: 1800.4, plays: 3, days: { [day(0)]: 900, [day(1)]: 900, [day(2)]: 0.4 }, videos: { aaaaaaaaaaa: { secs: 1800.4, plays: 3, title: 'A' } }, hours: { 8: 0.4, 21: 1800 } });
  assert.equal(thin['3-day streak'], false, 'a fraction of a second does not make a streak day for the badge, got ' + JSON.stringify(thin));
  assert.equal(thin['Early bird'], false, 'nor does a fraction of a second in the morning earn the early bird badge, got ' + JSON.stringify(thin));
  // The same shape with real watching earns both.
  const real = await run({ total: 5400, plays: 3, days: { [day(0)]: 900, [day(1)]: 900, [day(2)]: 3600 }, videos: { aaaaaaaaaaa: { secs: 5400, plays: 3, title: 'A' } }, hours: { 8: 1200, 21: 4200 } });
  assert.equal(real['3-day streak'], true, 'three real days in a row still earn the streak badge, got ' + JSON.stringify(real));
  assert.equal(real['Early bird'], true, 'and real morning watching still earns the early bird badge, got ' + JSON.stringify(real));
  console.log('PASS the streak and hour badges need whole seconds, like the calendar and the hours line');
});
