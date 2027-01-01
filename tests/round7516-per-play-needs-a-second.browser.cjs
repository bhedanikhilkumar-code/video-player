const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (stats) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, stats);
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const out = {};
      ['statsTotal', 'statsPerPlay'].forEach((id) => { const e = document.getElementById(id); if (e) { out[id] = e.textContent.replace(/\s+/g, ' ').trim(); out[id + 'Hidden'] = e.hidden; } });
      return out;
    });
  };
  const copyText = async () => {
    await p.evaluate(() => document.getElementById('statsCopyBtn').click());
    await p.waitForTimeout(400);
    return p.evaluate(() => navigator.clipboard.readText());
  };
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  const shape = (total, plays) => ({ total, plays, firstDay: today, videos: { aaaaaaaaaaa: { secs: total, plays, title: 'A' } }, days: { [today]: total }, hours: { 21: total } });

  // Round 7516: three plays and 2.9 s in total averaged 0.96 s, and the line printed "0 sec" while
  // the totals line directly above it refused to print a zero second.
  const thin = await run(shape(2.9, 3));
  assert.equal(thin.statsTotal, '2 sec watched \u00b7 3 plays \u00b7 1 video', 'the totals line keeps the seconds it has, got ' + JSON.stringify(thin.statsTotal));
  assert.equal(thin.statsPerPlayHidden, true, 'an average under a whole second has nothing to show, got ' + JSON.stringify(thin.statsPerPlay));
  const thinCopy = await copyText();
  assert.doesNotMatch(thinCopy, /Average per play/, 'the copied stats must not carry a zero-second average, got ' + JSON.stringify(thinCopy));

  // One whole second per play is the first average worth printing, and it reaches the copy.
  const real = await run(shape(3, 3));
  assert.equal(real.statsPerPlay, 'Average per play: 1 sec \u00b7 3 plays', 'got ' + JSON.stringify(real.statsPerPlay));
  assert.equal(real.statsPerPlayHidden, false, 'a whole second per play shows the line');
  const realCopy = await copyText();
  assert.match(realCopy, /Average per play: 1 sec \u00b7 3 plays/, 'the copy carries the same line the card shows, got ' + JSON.stringify(realCopy));

  // A bigger average is untouched.
  const long = await run(shape(300, 3));
  assert.equal(long.statsPerPlay, 'Average per play: 2 min \u00b7 3 plays', 'got ' + JSON.stringify(long.statsPerPlay));
});
