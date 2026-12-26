const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Monday May 17: the stats card's "This week" is the calendar week (today only), while the
  // two-week trend card's bars are a rolling 14 days.
  await p.clock.install({ time: new Date('2027-05-17T12:00:00') });
  const seed = (days, lang) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: Object.values(s.days).reduce((a, b) => a + b, 0), plays: 4, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 1, plays: 4, title: 'A' } }, days: s.days, hours: { 20: 1 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, lang });
  const read = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 350));
      const card = document.getElementById('trendCard');
      if (card && !card.open) card.open = true;
      await new Promise((r) => setTimeout(r, 250));
      const g = (id) => { const e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
      const desc = card ? card.querySelector('.r239-desc') : null;
      return { sum: g('trendSum'), desc: desc ? desc.textContent.replace(/\s+/g, ' ').trim() : '', week: g('statsWeek') };
    });
  };

  await seed({ '2027-05-16': 3600, '2027-05-17': 600 }, 'en');
  const a = await read();
  console.log('week line "' + a.week + '" | trend sum "' + a.sum + '" | trend desc "' + a.desc + '"');
  // Round 7605: the card called a rolling seven days "This week" while the line above it uses the
  // calendar week, so one panel showed two different "This week" figures.
  assert.match(a.week, /^This week: 10 min/, 'the stats card counts the calendar week, got ' + JSON.stringify(a.week));
  assert.ok(!/This week:/.test(a.sum), 'the trend card does not call its rolling window this week, got ' + JSON.stringify(a.sum));
  assert.match(a.sum, /^Last 7 days: 1 hr 10 min/, 'it names the seven days it sums, got ' + JSON.stringify(a.sum));
  assert.match(a.sum, /the 7 days before: /, 'and the window it compares with, got ' + JSON.stringify(a.sum));
  assert.match(a.desc, /last 7 days compare with the 7 before/, 'the description says the same, got ' + JSON.stringify(a.desc));

  // A gap the printed figures do not show: round 9043 floors the minutes, so 903 s and 900 s both print
  // "15 min", and a third of a percent is a share of 0%. The seed used to be 899 s against 920 s, which
  // rounded to "15 min" on both sides before the flooring and now prints 14 min against 15 min.
  await seed({ '2027-05-10': 900, '2027-05-11': 903 }, 'en');
  const b2 = await read();
  console.log('903 s vs 900 s: trend sum "' + b2.sum + '"');
  assert.match(b2.sum, /Last 7 days: 15 min \u00b7 the 7 days before: 15 min \(0%\)/, 'a gap the figures hide is 0%, got ' + JSON.stringify(b2.sum));

  // The new words are translated, not left in English on a Hindi phone.
  await seed({ '2027-05-16': 3600, '2027-05-17': 600 }, 'hi');
  const hi = await read();
  console.log('hi trend sum "' + hi.sum + '"');
  assert.match(hi.sum, /\u092a\u093f\u091b\u0932\u0947 7 \u0926\u093f\u0928:/, 'the Hindi summary names the seven days in Hindi, got ' + JSON.stringify(hi.sum));
  assert.ok(!/Last 7 days|the 7 days before/.test(hi.sum), 'with no English left in it, got ' + JSON.stringify(hi.sum));
});
