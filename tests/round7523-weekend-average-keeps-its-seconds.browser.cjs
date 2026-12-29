const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let wd = null, sa = null;
  for (let i = 0; i < 10; i++) { const d = new Date(Date.now() - i * 86400000), g = d.getDay(); if (g >= 1 && g <= 5 && !wd) wd = dk(d); if (g === 6 && !sa) sa = dk(d); }
  const run = async (wdv, wev) => {
    await p.evaluate((s) => {
      const days = {}; days[s.wd] = s.wdv; days[s.sa] = s.wev;
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.wdv + s.wev, plays: 2, firstDay: s.sa, videos: { aaaaaaaaaaa: { secs: s.wdv + s.wev, plays: 2, title: 'A' } }, days: days, hours: { 21: s.wdv + s.wev } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { wd, sa, wdv, wev });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => { const e = document.getElementById('statsWend'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
  };

  // Round 7523: both averages were rounded to whole minutes before they were printed and compared,
  // so a weekday average of 20 s read "0 sec/day" and a weekend average of 40 s read "1 min/day" -
  // two watched days reported as none and as more than they held, with the line calling them the
  // same. The sides print the whole seconds they are compared on.
  const seconds = await run(20, 40);
  console.log('20 s weekday vs 40 s weekend: "' + seconds + '"');
  assert.match(seconds, /weekdays 20 sec\/day \(1 day\)/, 'a 20 s weekday average is 20 sec, got ' + JSON.stringify(seconds));
  assert.match(seconds, /weekends 40 sec\/day \(1 day\)/, 'a 40 s weekend average is 40 sec, not a minute, got ' + JSON.stringify(seconds));
  assert.match(seconds, /\+100%/, 'double is +100%, got ' + JSON.stringify(seconds));
  assert.doesNotMatch(seconds, /(^|\s)0 sec\/day/, 'neither side is nothing, got ' + JSON.stringify(seconds));

  const mixed = await run(45, 300);
  console.log('45 s weekday vs 5 min weekend: "' + mixed + '"');
  assert.match(mixed, /weekdays 45 sec\/day/, '45 s is 45 sec, got ' + JSON.stringify(mixed));
  assert.match(mixed, /weekends 5 min\/day/, '5 min stays 5 min, got ' + JSON.stringify(mixed));
  assert.match(mixed, /\+567%/, '5 min against 45 s is +567%, got ' + JSON.stringify(mixed));

  // Whole minutes on both sides are untouched, and an even split still says so. The seed is a genuinely
  // even split now: 2880 s against 2856 s used to round to the same 48 min, and round 9043 floors the
  // minutes, so that pair prints 48 and 47 and is not an even split any more. The intent - two equal
  // averages read the same and are called the same - is what this case is for.
  const minutes = await run(2880, 2880);
  console.log('48 min both sides: "' + minutes + '"');
  assert.match(minutes, /weekends 48 min\/day \(1 day\)/, 'got ' + JSON.stringify(minutes));
  assert.match(minutes, /weekdays 48 min\/day \(1 day\)/, 'got ' + JSON.stringify(minutes));
  assert.match(minutes, /about the same/, 'got ' + JSON.stringify(minutes));
});
