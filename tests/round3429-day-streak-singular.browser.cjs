const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 26; i++) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = 3600; total += 3600; }
  const seed = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, goalMin: 60 }));
    }, { st: { total, plays: 26, videos: { dQw4w9WgXcQ: { secs: total, plays: 26, title: 'Test video' } }, days, hours: { 21: total } }, lang });
    await boot();
  };

  // Round 7536: this test followed round 7530's new wording on the cards; it was left red when
  // 7530 landed and the suite caught it.
  // The on-screen goal line names one streak, so a 26 day run is "26 day goal streak", not "26 day goal
  // streaks". Round 9028: the line's own words became "day goal streak" (it reads beside "days watched in
  // a row" on the cards now), so the pin that still expected "26 day streak" was red on a clean main.
  // Round 7530 gave the share cards their own words for the run of days they count ("26 days in a
  // row"), so the card checks below follow that line while the goal line keeps its own wording.
  await seed('en');
  const goalText = await p.evaluate(() => (document.getElementById('goalStatus') || {}).textContent || '');
  assert.match(goalText, /26 day goal streak(?!s)/, 'the goal line says "26 day goal streak", got "' + goalText + '"');
  assert.ok(!/day goal streaks/.test(goalText), 'the goal line does not say "day goal streaks", got "' + goalText + '"');

  const cards = async () => p.evaluate(async () => {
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

  const en = await cards();
  for (const [name, lines] of [['month card', en.month], ['week card', en.week]]) {
    assert.ok(lines && lines.length, 'the ' + name + ' drew text');
  // Round 9028: the cards say "N days watched in a row". Round 4467 gave the picture its own words so the
  // card's run of days is not read as the app's goal streak, which keeps "days in a row"; these four
  // pins still looked for the old wording and were red on a clean origin/main.
    const streak = lines.filter((l) => /days watched in a row/.test(l));
    assert.equal(streak.length, 1, 'the ' + name + ' draws one run-of-days line, got ' + JSON.stringify(streak));
    assert.equal(streak[0], '26 days watched in a row', 'the ' + name + ' says "26 days watched in a row" for one 26-day run, got "' + streak[0] + '"');
  }

  // Hindi keeps its own wording, which is already correct for any count.
  await seed('hi');
  const hi = await cards();
  const hiStreak = (hi.month || []).filter((l) => /दिन लगातार/.test(l));
  assert.equal(hiStreak.length, 1, 'the Hindi month card draws one run-of-days line, got ' + JSON.stringify(hiStreak));
  assert.equal(hiStreak[0], '26 दिन लगातार देखे', 'the Hindi month card says "26 दिन लगातार देखे", got "' + hiStreak[0] + '"');

  console.log('PASS the cards read "26 days watched in a row" in English and "26 दिन लगातार देखे" in Hindi, the goal line keeps "26 day goal streak"');
});
