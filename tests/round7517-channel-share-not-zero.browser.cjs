const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (vids, chans, lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: Object.values(s.vids).reduce((a, v) => a + v.secs, 0), plays: 4, firstDay: s.today, videos: s.vids, days: { [s.today]: 100 }, hours: { 21: 100 } }));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify(s.chans));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { vids, chans, today, lang });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const btn = document.getElementById('statsChanBtn');
      if (btn && !btn.hidden) btn.click();
      const list = document.getElementById('statsChanList');
      return { top: (document.getElementById('statsTopChan') || {}).textContent, rows: list ? Array.from(list.children).map((c) => c.textContent) : [] };
    });
  };
  const big = { bigvid000001: { secs: 60000, plays: 2, title: 'Big one' } };
  const small = { smallvid0001: { secs: 60, plays: 1, title: 'Small one' } };
  const chans = { bigvid000001: 'Big Channel', smallvid0001: 'Small Channel' };

  // Round 7517: a channel with a whole minute of watching printed "0%" beside that minute, because a
  // share under half a percent rounds to zero and the row contradicted its own time.
  const tiny = await run(Object.assign({}, big, small), chans, 'en');
  assert.equal(tiny.top, 'Top channels: Big Channel 16 hr 40 min \u00b7 Small Channel 1 min', 'got ' + JSON.stringify(tiny.top));
  assert.equal(tiny.rows[1], 'Small Channel \u00b7 1 min \u00b7 <1%', 'a minute of watching is not nothing, got ' + JSON.stringify(tiny.rows));
  // Round 7686 supersedes this line's 100%: Big Channel holds 60000 of 60060 seconds while the row
  // under it is visibly showing the other minute, so a row that does not hold everything stops at
  // 99%. The rest of this test - the "<1%" wording and the real 50/50 shares - is unchanged.
  assert.equal(tiny.rows[0], 'Big Channel \u00b7 16 hr 40 min \u00b7 99%', 'the top row keeps its share without claiming the whole, got ' + JSON.stringify(tiny.rows));
  tiny.rows.forEach((r) => assert.doesNotMatch(r, /\u00b7 0%$/, 'no row may read 0% beside a time, got ' + JSON.stringify(tiny.rows)));

  // The same row in Hindi and Gujarati says the same thing, not the raw key.
  const hindi = await run(Object.assign({}, big, small), chans, 'hi');
  assert.match(hindi.rows[1], /\u00b7 <1%$/, 'the share reads the same in Hindi, got ' + JSON.stringify(hindi.rows));
  const guj = await run(Object.assign({}, big, small), chans, 'gu');
  assert.match(guj.rows[1], /\u00b7 <1%$/, 'the share reads the same in Gujarati, got ' + JSON.stringify(guj.rows));

  // Real shares are untouched.
  const equal = await run({ aaa: { secs: 300, plays: 1, title: 'A' }, bbb: { secs: 300, plays: 1, title: 'B' } }, { aaa: 'Alpha', bbb: 'Beta' }, 'en');
  assert.deepEqual(equal.rows.slice(0, 2), ['Alpha \u00b7 5 min \u00b7 50%', 'Beta \u00b7 5 min \u00b7 50%'], 'got ' + JSON.stringify(equal.rows));
});
