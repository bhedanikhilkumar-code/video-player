// Round 9566 (w2): a one-day streak is one day.
//
// The activity calendar's summary said "Current streak: 1 days · Longest streak: 1 days" for a person who had
// watched on one day, which is the most common streak there is. Both counts pick the form that fits now.
const assert = require('node:assert/strict');

const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const daysBack = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return key(d); };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  async function read(days, lang) {
    await p.evaluate(({ days, lang }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [] }));
      const dayMap = {};
      days.forEach((k) => { dayMap[k] = 600; });
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: days.length * 600, plays: days.length, videos: {}, days: dayMap, hours: {} }));
    }, { days, lang });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { document.getElementById('actCalCard').open = true; });
    await p.waitForTimeout(600);
    return p.evaluate(() => (document.getElementById('acSum') || {}).textContent.replace(/\s+/g, ' ').trim());
  }

  const one = await read([daysBack(0)], 'en');
  assert.ok(/Current streak: 1 day ·/.test(one), 'one day watched reads as one day, got "' + one + '"');
  assert.ok(/Longest streak: 1 day$/.test(one), 'the longest streak is one day too, got "' + one + '"');

  const three = await read([daysBack(0), daysBack(1), daysBack(2)], 'en');
  assert.ok(/Current streak: 3 days ·/.test(three), 'three days read as three days, got "' + three + '"');
  assert.ok(/Longest streak: 3 days$/.test(three), 'and the longest is three days, got "' + three + '"');

  // A gap: the current streak is one day, the longest is two.
  const mixed = await read([daysBack(0), daysBack(3), daysBack(4)], 'en');
  assert.ok(/Current streak: 1 day ·/.test(mixed) && /Longest streak: 2 days$/.test(mixed), 'a gap keeps each count its own, got "' + mixed + '"');

  const hi = await read([daysBack(0)], 'hi');
  assert.ok(/दिन/.test(hi), 'the Hindi page counts the streak in Hindi, got "' + hi + '"');

  assert.deepEqual(errors, []);
  console.log('PASS the activity calendar counts a one-day streak as one day');
}).catch((e) => { console.error(e); process.exitCode = 1; });
