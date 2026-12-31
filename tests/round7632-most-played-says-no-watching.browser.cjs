const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (lang) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600.4, plays: 5, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 600, plays: 2, title: 'A' }, bbbbbbbbbbb: { secs: 0.4, plays: 3, title: 'B' } }, days: { '2027-05-15': 600 }, hours: { 20: 600 } }));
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
  // Round 7632: a video started and closed straight away holds plays but no whole second, and the
  // card wrote "3 plays · 0 sec" - the wording rounds 3445, 3478 and 3484 removed from every other
  // surface, where a day or a video with nothing watched says "No watching".
  console.log('most played rows en: ' + JSON.stringify(en));
  assert.ok(en.some((r) => /3 plays \u00b7 No watching/.test(r)), 'the empty video says No watching, got ' + JSON.stringify(en));
  assert.ok(!en.some((r) => /0 sec/.test(r)), 'and no row says 0 sec, got ' + JSON.stringify(en));
  assert.ok(en.some((r) => /2 plays \u00b7 10 min/.test(r)), 'a watched video keeps its time, got ' + JSON.stringify(en));

  // The same words in Hindi.
  await seed('hi');
  const hi = await rows();
  console.log('most played rows hi: ' + JSON.stringify(hi));
  assert.ok(hi.some((r) => /\u0915\u0941\u091b \u0928\u0939\u0940\u0902 \u0926\u0947\u0916\u093e/.test(r)), 'the Hindi row says No watching, got ' + JSON.stringify(hi));
  assert.ok(!/0 sec/.test(hi.join(' ')), 'with no English units left, got ' + JSON.stringify(hi));
});
