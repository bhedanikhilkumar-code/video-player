const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Tracking began on April 10, so last month's compared days only start there.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-04-10': 1200, '2027-04-12': 600, '2027-05-02': 900, '2027-05-13': 1800, '2027-05-15': 600 };
  const seed = (firstDay, d) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 5100, plays: 5, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: 5100, plays: 5, title: 'A' } }, days: s.days, hours: { 20: 5100 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { firstDay, days: d });
  const read = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 400));
      const e = document.getElementById('statsMonthCmp');
      return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
    });
  };

  await seed('2027-04-10', days);
  const cmp = await read();
  console.log('tracked since April 10: comparison line "' + cmp + '"');
  // Round 7594: the compared days ran from last month's 1st in the label while the sum could only
  // start at the first tracked day, so the line named twelve days it had no data for.
  assert.ok(!/April 1-15/.test(cmp), 'the label does not claim days before tracking began, got ' + JSON.stringify(cmp));
  assert.match(cmp, /April 10-15/, 'it names the days it compared, got ' + JSON.stringify(cmp));
  assert.match(cmp, /\u00b7 30 min$/, 'and the total of those days, got ' + JSON.stringify(cmp));

  // A device tracking since March has the whole of April to compare with, so the label keeps 1-15.
  await seed('2027-03-01', { '2027-04-03': 900, '2027-04-12': 900, '2027-05-02': 900, '2027-05-13': 1800, '2027-05-15': 600 });
  const full = await read();
  console.log('tracked since March: comparison line "' + full + '"');
  assert.match(full, /April 1-15/, 'a fully tracked last month keeps its whole range, got ' + JSON.stringify(full));
  assert.match(full, /\u00b7 30 min$/, 'with both its days counted, got ' + JSON.stringify(full));
});
