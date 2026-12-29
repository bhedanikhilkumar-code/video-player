const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const days = {};
  days[dk(now)] = 600;                                   // today: 10 min
  days[dk(new Date(now.getTime() - 3 * 86400000))] = 600; // three days ago: 10 min
  const first = dk(new Date(now.getTime() - 3 * 86400000)); // tracking began three days ago
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1200, plays: 2, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 1200, plays: 2, title: 'A' } }, days: s.days, hours: { 21: 1200 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, first, lang });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const daysEl = document.getElementById('statsDays');
      const titles = [].slice.call(daysEl.querySelectorAll('.stats-bar')).map((b) => b.title);
      const cal = [].slice.call(document.getElementById('statsCal').querySelectorAll('i')).map((c) => c.title);
      return { aria: daysEl.getAttribute('aria-label') || '', titles, cal };
    });
  };
  const en = await run('en');
  const notTracked = en.titles.filter((t) => /not tracked yet/.test(t));
  const noWatching = en.titles.filter((t) => /No watching/.test(t));
  const watched = en.titles.filter((t) => /10 min/.test(t));
  const calEarly = en.cal.filter((t) => /not tracked yet/.test(t));
  console.log('day cells ' + en.titles.length + ': notTracked=' + notTracked.length + ' noWatching=' + noWatching.length + ' watched=' + watched.length + ' calEarly=' + calEarly.length + ' | aria: ' + en.aria);
  assert.ok(/not tracked yet/.test(en.aria), 'the read-aloud label says the early days were not tracked, got "' + en.aria + '"');
  assert.equal(notTracked.length, 3, 'the three days before tracking began say so, got ' + JSON.stringify(en.titles));
  assert.equal(noWatching.length, 2, 'the empty days after tracking began still say no watching, got ' + JSON.stringify(en.titles));
  assert.equal(watched.length, 2, 'the two watched days keep their time, got ' + JSON.stringify(en.titles));
  assert.ok(calEarly.length > 0, 'the calendar says the same for days before tracking began, got ' + JSON.stringify(en.cal.slice(0, 5)));
  assert.ok(en.cal.some((t) => /No watching/.test(t)), 'the calendar still says no watching for empty tracked days');
  const hi = await run('hi');
  console.log('hi aria: ' + hi.aria);
  assert.ok(/\u0924\u092c \u091f\u094d\u0930\u0948\u0915 \u0928\u0939\u0940\u0902 \u0939\u0941\u0906/.test(hi.aria), 'Hindi says it too, got "' + hi.aria + '"');
  const gu = await run('gu');
  console.log('gu aria: ' + gu.aria);
  assert.ok(/\u0aa4\u0acd\u0aaf\u0abe\u0ab0\u0ac7 \u0a9f\u0acd\u0ab0\u0ac5\u0a95 \u0aa5\u0aaf\u0ac1\u0a82 \u0aa8\u0ab9\u0acb\u0aa4\u0ac1\u0a82/.test(gu.aria), 'Gujarati says it too, got "' + gu.aria + '"');
});
