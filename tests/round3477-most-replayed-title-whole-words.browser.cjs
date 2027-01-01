const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {}; for (let i = 0; i < 5; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1200;
  const run = async (lang, title) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 9000, plays: 20, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 6000, plays: 14, title: s.title } }, days: s.days, hours: { 21: 9000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, title, first: dk(new Date(now.getTime() - 4 * 86400000)) });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(350);
    return p.evaluate(() => document.getElementById('statsInsight').textContent.trim());
  };
  const long = await run('en', 'Cooking a very long Sunday lunch for the whole family');
  const m = /Most replayed: (.*) \(14 plays\)/.exec(long);
  assert.ok(m, 'the replayed title is in the line, got "' + long + '"');
  const shown = m[1];
  assert.ok(shown.endsWith('\u2026'), 'a long title is shortened, got "' + shown + '"');
  const head = shown.slice(0, -1);
  assert.ok('Cooking a very long Sunday lunch for the whole family'.indexOf(head) === 0, 'the shown title is the start of the real one, got "' + shown + '"');
  assert.ok(/[A-Za-z]$/.test(head), 'the cut lands on a whole word, got "' + shown + '"');
  assert.equal(head.split(' ').pop(), 'lunch', 'the cut keeps the last whole word that fits, got "' + head + '"');
  const short = await run('en', 'Beta clip');
  assert.match(short, /Most replayed: Beta clip \(14 plays\)/, 'a short title is untouched, got "' + short + '"');
  const oneWord = await run('en', 'Supercalifragilisticexpialidociousandthensomemoretext');
  assert.ok(/Most replayed: \S+\u2026/.test(oneWord), 'a title with no space still gets shortened, got "' + oneWord + '"');
});
