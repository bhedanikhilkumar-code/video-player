const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const at = (o) => dk(new Date(Date.now() - o * 86400000));
  const days = { [at(3)]: 7200, [at(2)]: 3600, [at(1)]: 1800 };
  const total = 12600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ done: true }, { done: true }, { done: false }, { done: false }] }));
  }, { st: { total, plays: 3, videos: { a: { secs: total, plays: 3, title: 'Vid' } }, days, hours: { 20: total } } });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
  await p.waitForTimeout(350);

  const t = await p.evaluate(() => {
    const ids = ['statsTotal', 'statsToday', 'statsYest', 'statsWeek', 'statsMonth', 'statsMonthCmp', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince', 'statsHoursSum', 'statsTopChan', 'statsInsight', 'goalStatus', 'wgoalStatus'];
    const lines = ids.map((id) => { const el = document.getElementById(id); return el && !el.hidden ? el.textContent.trim() : ''; }).filter(Boolean);
    return { lines, best: (document.getElementById('statsBest') || {}).textContent || '', insight: (document.getElementById('statsInsight') || {}).textContent || '' };
  });
  const named = t.lines.filter((l) => /Best day/.test(l));
  assert.equal(named.length, 1, 'the panel names the best day once, got ' + JSON.stringify(named));
  assert.match(t.best, /^Best day: /, 'the dedicated Best day line keeps it, got "' + t.best + '"');
  assert.ok(!/Best day/.test(t.insight), 'the insights line does not repeat it, got "' + t.insight + '"');
  assert.match(t.insight, /Average per active day: 1 hr 10 min/, 'the insights line keeps its own average, got "' + t.insight + '"');
  assert.match(t.insight, /Most replayed: Vid \(3 plays\)/, 'the insights line keeps the most replayed video, got "' + t.insight + '"');
  console.log('PASS the panel names the best day once');
});
