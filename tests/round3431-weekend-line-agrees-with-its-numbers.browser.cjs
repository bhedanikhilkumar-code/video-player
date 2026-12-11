const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Dec 1-4 2026 are Tue-Fri (weekdays), Dec 5-6 are Sat-Sun.
  const weekdaySecs = 2880; // 48.0 min
  const weekendSecs = 2856; // 47.6 min, which fmtWatch also prints as 48 min
  const seed = async (lang, wd, we) => {
    const days = { '2026-12-01': wd, '2026-12-02': wd, '2026-12-03': wd, '2026-12-04': wd, '2026-12-05': we, '2026-12-06': we };
    const total = wd * 4 + we * 2;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { st: { total, plays: 6, videos: { dQw4w9WgXcQ: { secs: total, plays: 6, title: 'Test video' } }, days, hours: { 20: total } }, lang });
    await boot();
    // The line's own parts are unbreakable now (round 3463), so its spaces are non-breaking;
    // the assertions read it as plain text.
    return p.evaluate(() => { const el = document.getElementById('statsWend'); return el && !el.hidden ? el.textContent.trim().replace(/\u00a0/g, ' ') : null; });
  };

  const same = await seed('en', weekdaySecs, weekendSecs);
  assert.ok(same, 'the weekend line is shown');
  assert.match(same, /48 min\/day \(2 days\)/, 'weekends print 48 min a day, got "' + same + '"');
  assert.match(same, /48 min\/day \(4 days\)/, 'weekdays print 48 min a day, got "' + same + '"');
  assert.ok(!/-1%|\+1%/.test(same), 'the line does not claim a 1% gap between two figures that print the same, got "' + same + '"');
  assert.match(same, /about the same/i, 'two averages that print the same read as about the same, got "' + same + '"');

  const big = await seed('en', 1800, 3600);
  assert.match(big, /\+100%/, 'a real gap is still a percentage, got "' + big + '"');
  assert.ok(!/about the same/i.test(big), 'a real gap is not called about the same, got "' + big + '"');

  const hi = await seed('hi', weekdaySecs, weekendSecs);
  assert.match(hi, /लगभग बराबर/, 'the Hindi line says the same thing in Hindi, got "' + hi + '"');

  console.log('PASS the weekend line only claims a gap its two figures show');
});
