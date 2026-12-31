const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (hours) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1000, plays: 2, firstDay: s.today, videos: { aaaaaaaaaaa: { secs: 1000, plays: 2, title: 'A' } }, days: { [s.today]: 1000 }, hours: s.hours }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { hours, today });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ({
      sum: (document.getElementById('statsHoursSum') || {}).textContent.replace(/\s+/g, ' ').trim(),
      peak: (document.getElementById('statsPeakHour') || {}).textContent.replace(/\s+/g, ' ').trim(),
    }));
  };

  // Round 7522: the line named a block once it held 40% of the watching by the raw share, but the
  // percentage it prints is rounded. A 39.5% evening printed "40%" beside the line that said the
  // watching was spread across the day - the same 40% named in one reading and denied in the other.
  const thin = await run({ 8: 300, 14: 305, 19: 395 });
  console.log('39.5% evening: peak "' + thin.peak + '" | line "' + thin.sum + '"');
  assert.match(thin.peak, /40%/, 'sanity: the evening hour prints 40%, got ' + JSON.stringify(thin));
  assert.match(thin.sum, /evening\. \(40%\)/, 'a block that prints 40% is the one the line names, got ' + JSON.stringify(thin.sum));
  assert.doesNotMatch(thin.sum, /spread across the day/, 'got ' + JSON.stringify(thin.sum));

  const under = await run({ 8: 300, 14: 306, 19: 394 });
  console.log('39.4% evening: peak "' + under.peak + '" | line "' + under.sum + '"');
  assert.match(under.peak, /39%/, 'sanity: 39.4% prints 39%, got ' + JSON.stringify(under));
  assert.match(under.sum, /spread across the day/, 'a block that prints 39% is not named, got ' + JSON.stringify(under.sum));

  const atLine = await run({ 8: 300, 14: 300, 19: 400 });
  console.log('exactly 40%: line "' + atLine.sum + '"');
  assert.match(atLine.sum, /evening\. \(40%\)/, 'exactly 40% is named, got ' + JSON.stringify(atLine.sum));

  const over = await run({ 8: 300, 14: 296, 19: 404 });
  console.log('40.4% evening: line "' + over.sum + '"');
  assert.match(over.sum, /evening\. \(40%\)/, 'and so is 40.4%, got ' + JSON.stringify(over.sum));
});
