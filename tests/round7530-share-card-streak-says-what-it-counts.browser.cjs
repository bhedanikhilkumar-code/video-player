const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // Three days in a row with a minute each, under a 15 min daily goal: the app's goal streak is 0,
  // the share cards' run of watched days is 3. That is the case the two labels disagreed on.
  const days = {}; let total = 0;
  for (let i = 0; i < 3; i++) { days[dk(new Date(Date.now() - i * 86400000))] = 60; total += 60; }
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.stats));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    }, { stats: { total, plays: 3, videos: { dQw4w9WgXcQ: { secs: total, plays: 3, title: 'Test video' } }, days, hours: { 21: total } }, lang });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    return p.evaluate(async () => {
      const seen = [];
      const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
      proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
      const grab = async (id) => {
        seen.length = 0;
        const b = document.getElementById(id); if (!b) return null;
        b.click();
        await new Promise((r) => setTimeout(r, 800));
        return seen.slice();
      };
      const week = await grab('weekCardBtn');
      const month = await grab('monthCardBtn294');
      const card = (document.getElementById('goalStatus') || {}).textContent || '';
      return { week, month, card };
    });
  };

  // Round 7530: the share cards' streak counts days with any watching, while the app's own "day
  // streak" on the daily goal line counts days that reached the goal. Same words, different
  // numbers: a phone with a 15 min goal read "3 day streak" on the picture it shared and no streak
  // at all in the app. The pictures name the run they count now.
  const en = await run('en');
  console.log('en card: "' + en.card.trim() + '"');
  console.log('en week card drew: ' + JSON.stringify(en.week));
  console.log('en month card drew: ' + JSON.stringify(en.month));
  assert.ok(!/day streak/.test(en.card), 'sanity: a 1 min day under a 15 min goal leaves the app with no goal streak, got ' + JSON.stringify(en.card));
  for (const [name, lines] of [['week card', en.week], ['month card', en.month]]) {
    assert.ok(lines && lines.length, 'the ' + name + ' drew text');
    assert.equal(lines.filter((l) => /day streak/.test(l)).length, 0, 'the ' + name + ' no longer borrows the goal streak words, got ' + JSON.stringify(lines.filter((l) => /streak/.test(l))));
    // The cards draw "days watched in a row" (index.html:90315 and :51992): the run they count is a run
    // of days with watching on them, and the longer phrase says so. This filter looked for the shorter
    // phrase, which no card draws, so it found nothing on a card that was drawing the right line.
    const runLine = lines.filter((l) => /days (watched in a row|in a row)/.test(l));
    assert.equal(runLine.length, 1, 'the ' + name + ' names the run it counts, got ' + JSON.stringify(runLine));
    assert.equal(runLine[0], '3 days watched in a row', 'the ' + name + ' counts the three watched days, got ' + JSON.stringify(runLine[0]));
  }

  const hi = await run('hi');
  console.log('hi week card drew: ' + JSON.stringify(hi.week));
  console.log('hi month card drew: ' + JSON.stringify(hi.month));
  const hiWeek = hi.week.filter((l) => /\u0926\u093f\u0928 \u0932\u0917\u093e\u0924\u093e\u0930/.test(l));
  assert.equal(hiWeek.length, 1, 'the Hindi week card says the run in Hindi, got ' + JSON.stringify(hi.week.filter((l) => /3 /.test(l))));
  // The Hindi row follows the English one: "days watched in a row" is \u0926\u093f\u0928 \u0932\u0917\u093e\u0924\u093e\u0930 \u0926\u0947\u0916\u0947 (index.html:4551).
  assert.equal(hiWeek[0], '3 \u0926\u093f\u0928 \u0932\u0917\u093e\u0924\u093e\u0930 \u0926\u0947\u0916\u0947', 'the Hindi line is translated, got ' + JSON.stringify(hiWeek[0]));
  const hiMonth = hi.month.filter((l) => /\u0aa6\u0abf\u0ab5\u0ab8 \u0ab8\u0aa4\u0aa4/.test(l) || /\u0926\u093f\u0928 \u0932\u0917\u093e\u0924\u093e\u0930/.test(l));
  console.log('hi run lines: week=' + JSON.stringify(hiWeek) + ' month=' + JSON.stringify(hiMonth));
  assert.equal(hiMonth.length, 1, 'the month card is translated too, got ' + JSON.stringify(hi.month.filter((l) => /3 /.test(l))));
});
