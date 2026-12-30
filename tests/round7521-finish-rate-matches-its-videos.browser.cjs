const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (n, done) => {
    await p.evaluate((s) => {
      const hist = []; for (let i = 0; i < s.n; i++) hist.push({ t: 'v' + i, done: i < s.done });
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: hist }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600, plays: 2, firstDay: s.today, videos: { aaaaaaaaaaa: { secs: 600, plays: 2, title: 'A' } }, days: { [s.today]: 600 }, hours: { 21: 600 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { n, done, today });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => { const e = document.getElementById('statsInsight'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
  };

  // Round 7521: the finish rate is a rounded percentage of the videos started, so 200 finished of
  // 201 read "100%" with a video still open, and one finished of 300 read "0%" with one finished.
  // A rate may not claim more or less than the counts beside it show.
  // Round 8511: both fixtures here start more videos than the saved history keeps (the cap is 20, and
  // round 7629 put "at least" in front of a count at the cap), so the count beside the rate reads
  // "at least 300 started" and "at least 201 started". The point of the assertions is unchanged - a
  // rate may not claim more or less than the counts beside it show - and the count still names the
  // number the fixture seeded.
  const oneOfMany = await run(300, 1);
  assert.match(oneOfMany, /Finish rate: <1% \u00b7 at least 300 started/, 'one finished of 300 is under a percent, not none, got ' + JSON.stringify(oneOfMany));
  assert.doesNotMatch(oneOfMany, /Finish rate: 0%/, 'got ' + JSON.stringify(oneOfMany));

  const almostAll = await run(201, 200);
  assert.match(almostAll, /Finish rate: 99% \u00b7 at least 201 started/, '200 finished of 201 is not all of them, got ' + JSON.stringify(almostAll));
  assert.doesNotMatch(almostAll, /Finish rate: 100%/, 'got ' + JSON.stringify(almostAll));

  // The honest ends of the scale keep saying what they always said.
  const allDone = await run(4, 4);
  assert.match(allDone, /Finish rate: 100% \u00b7 4 started/, 'every started video finished is 100%, got ' + JSON.stringify(allDone));

  const half = await run(4, 2);
  assert.match(half, /Finish rate: 50% \u00b7 4 started/, 'got ' + JSON.stringify(half));
});
