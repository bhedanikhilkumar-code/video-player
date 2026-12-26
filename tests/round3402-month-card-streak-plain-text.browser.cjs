const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 30; i++) { const d = new Date(Date.now() - i * 86400000); const s = i === 7 ? 7200 : (i % 4 === 0 ? 3600 : 900); days[dk(d)] = s; total += s; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 30, videos: { dQw4w9WgXcQ: { secs: total, plays: 30, title: 'Test video' } }, days, hours: { 20: 4000 } });
  await boot();
  await p.evaluate(() => {
    window.__texts = [];
    const P = CanvasRenderingContext2D.prototype, of = P.fillText;
    P.fillText = function (t) { window.__texts.push(String(t)); return of.apply(this, arguments); };
    document.getElementById('monthCardBtn294').click();
  });
  const texts = await p.evaluate(() => window.__texts);
  assert.ok(texts.length > 3, 'the month card drew its text, got ' + texts.length + ' lines');
  const emoji = /[\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF\uFE0F\u{1F000}-\u{1FAFF}]/u;
  const bad = texts.filter((t) => emoji.test(t));
  assert.deepEqual(bad, [], 'no font-dependent emoji glyph is drawn on the card');
  // Round 9028: the cards say "N days watched in a row". Round 4467 gave the picture its own words so the
  // card's run of days is not read as the app's goal streak, which keeps "days in a row"; these four
  // pins still looked for the old wording and were red on a clean origin/main.
  const streakLine = texts.find((t) => /days watched in a row/.test(t));
  assert.ok(streakLine, 'the streak line is drawn');
  // Round 3429 settled the wording as "30 day streak" (one run); round 7530 renamed it "30 days
  // in a row" so the picture no longer borrows the app's goal streak words. This test is about
  // the line being plain text, not about the wording.
  assert.match(streakLine, /^(at least )?\d+ days watched in a row$/, 'the streak line reads as plain text, got "' + streakLine + '"');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(streakLine), 'and carries no emoji glyph, got "' + streakLine + '"');
  console.log('PASS the month card streak line is plain text: ' + streakLine);
});
