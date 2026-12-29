// Round 7685: the Most played card named a video with no stored title by its bare id ("1.
// dQw4w9WgXcQ"), which reads as a broken title, while every other stats surface names the same
// video "Video <id>" - the top videos list (3435), the spreadsheet (7649), the saved text file and
// the insights line (7680). It uses that fallback now, in the app's language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (lang) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 300, plays: 3, firstDay: '2027-05-01', videos: { dQw4w9WgXcQ: { secs: 300, plays: 3 } }, days: { '2027-05-15': 300 }, hours: { 20: 300 } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { lang });
  const rows = async () => {
    await boot();
    return p.evaluate(async () => {
      const card = document.getElementById('mostPlayedCard');
      if (card && !card.open) card.open = true;
      await new Promise((r) => setTimeout(r, 300));
      return Array.from(document.querySelectorAll('#mpList .mp-r')).map((r) => r.textContent.replace(/\s+/g, ' ').trim());
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  await seed('en');
  const en = await rows();
  assert.match(en[0], /^1\. Video dQw4w9WgXcQ/, 'a video with no stored title is named the way the stats list names it, got ' + JSON.stringify(en));
  assert.match(en[0], /3 plays \u00b7 5 min/, 'and keeps its plays and time, got ' + JSON.stringify(en));

  await seed('hi');
  const hi = await rows();
  assert.match(hi[0], /^1\. \u0935\u0940\u0921\u093f\u092f\u094b dQw4w9WgXcQ/, 'the fallback word follows the app language, got ' + JSON.stringify(hi));
  console.log('PASS the Most played card names an untitled video "Video <id>", as the stats list does');
});
