const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const days = { [ago(5)]: 18000, [ago(3)]: 3600, [ago(1)]: 900 };
  const run = async (firstDay) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { total: 22500, plays: 9, firstDay, videos: { dQw4w9WgXcQ: { secs: 22500, plays: 9, title: 'Test video' } }, days, hours: { 21: 22500 } });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ((document.getElementById('statsBest') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  };

  // Round 7534: the app keeps 100 days of day totals, so "Best day" is the best day still on the
  // device. A device older than that claimed a superlative it could no longer check - the window is
  // named now, the same way "Watching since" names it (round 3409).
  const old = await run(ago(200));
  console.log('200-day-old install best day line: "' + old + '"');
  assert.match(old, /^Best day: /, 'the line still names a day, got ' + JSON.stringify(old));
  assert.match(old, /in the last 100 days/, 'a device past the kept window says which window it means, got ' + JSON.stringify(old));
  const fresh = await run(ago(6));
  console.log('six-day-old install best day line: "' + fresh + '"');
  assert.match(fresh, /^Best day: /, 'the line still names a day, got ' + JSON.stringify(fresh));
  assert.doesNotMatch(fresh, /in the last 100 days/, 'a device inside the kept window keeps its plain wording, got ' + JSON.stringify(fresh));
});
