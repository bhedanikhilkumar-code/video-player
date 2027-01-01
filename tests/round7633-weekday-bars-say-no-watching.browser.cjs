const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Watched on two days only: Monday May 10 and Saturday May 15, 2027.
  const seed = (lang) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3000, plays: 2, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 3000, plays: 2, title: 'A' } }, days: { '2027-05-10': 1800, '2027-05-15': 1200 }, hours: { 20: 3000 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { lang });
  const read = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const card = document.getElementById('weekdayCard'); if (card && !card.open) card.open = true;
      await new Promise((r) => setTimeout(r, 400));
      const bars = document.getElementById('wdBars');
      return {
        aria: bars.getAttribute('aria-label') || '',
        titles: Array.from(bars.querySelectorAll('div > div')).map((e) => e.title || '').filter(Boolean),
        main: (document.getElementById('wdMain') || {}).textContent || '',
      };
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  await seed('en');
  const en = await read();
  // Round 7633: the seven bars covered every weekday, and the five with no watching were labelled
  // "0 sec" in the tooltip and in the chart's own description - the wording rounds 3445, 3478, 3484
  // and 7632 removed from every other surface.
  console.log('weekday chart en: aria "' + en.aria + '" | tooltips ' + JSON.stringify(en.titles) + ' | main "' + en.main + '"');
  assert.ok(!/0 sec/.test(en.aria), 'no weekday reads 0 sec in the description, got ' + JSON.stringify(en.aria));
  assert.ok(!en.titles.some((t) => /0 sec/.test(t)), 'nor in a bar tooltip, got ' + JSON.stringify(en.titles));
  assert.ok(/No watching/.test(en.aria), 'an empty weekday says No watching, got ' + JSON.stringify(en.aria));
  assert.match(en.main, /^Busiest weekday: Monday \(30 min total\)$/, 'the busiest line is unchanged, got ' + JSON.stringify(en.main));

  await seed('hi');
  const hi = await read();
  console.log('weekday chart hi: aria "' + hi.aria + '" | tooltips ' + JSON.stringify(hi.titles));
  assert.ok(/\u0915\u0941\u091b \u0928\u0939\u0940\u0902 \u0926\u0947\u0916\u093e/.test(hi.aria), 'the Hindi chart says No watching, got ' + JSON.stringify(hi.aria));
  assert.ok(!/0 sec/.test(hi.aria), 'with no English units left, got ' + JSON.stringify(hi.aria));
});
