const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 26; i++) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = 3600; total += 3600; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 26, videos: { dQw4w9WgXcQ: { secs: total, plays: 26, title: 'Test video' } }, days, hours: { 21: total } });
  await boot();
  const out = await p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const grab = async (id) => {
      seen.length = 0;
      const b = document.getElementById(id); if (!b) return null;
      b.click();
      await new Promise((r) => setTimeout(r, 900));
      return seen.slice();
    };
    const month = await grab('monthCardBtn294');
    const week = await grab('weekCardBtn');
    return { month, week };
  });
  for (const [name, lines] of [['month card', out.month], ['week card', out.week]]) {
    assert.ok(lines && lines.length, 'the ' + name + ' drew text');
  // Round 9028: the cards say "N days watched in a row". Round 4467 gave the picture its own words so the
  // card's run of days is not read as the app's goal streak, which keeps "days in a row"; these four
  // pins still looked for the old wording and were red on a clean origin/main.
    const streakLine = lines.filter((l) => /days watched in a row/.test(l));
    assert.equal(streakLine.length, 1, 'the ' + name + ' draws one streak line, got ' + JSON.stringify(streakLine));
    // Round 3429: this test used to demand the plural. A 26 day run is one streak, so English says
    // "26 day streak"; the plural read as 26 separate streaks. The Hindi and Gujarati wording never
    // changed - both languages name the noun once, whatever the count.
    assert.equal(streakLine[0], '26 days watched in a row', 'the ' + name + ' says "26 days watched in a row" for one 26-day run, got "' + streakLine[0] + '"');
  }
  console.log('PASS both cards say "26 days watched in a row" for one 26-day run');
});
